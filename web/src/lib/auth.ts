/**
 * ورود مشتری (با موبایل و کد پیامکی) و مدیر (نام کاربری و رمز).
 * - توکن نشست در کوکی httpOnly؛ در دیتابیس فقط SHA-256 آن ذخیره می‌شود.
 * - رمز مدیران با Argon2id هش می‌شود.
 * - محدودیت تلاش (rate limit) برای ورود و ارسال کد در جدول rate_limits.
 */
import "server-only";
import crypto from "node:crypto";
import { cookies, headers } from "next/headers";
import { and, eq, gt, lt, sql } from "drizzle-orm";
import { hash as argonHash, verify as argonVerify } from "@node-rs/argon2";
import { getDb, schema } from "./db";

export const COOKIE = { customer: "aven_c", admin: "aven_a" } as const;
const AGE = { customer: 60 * 60 * 24 * 60, admin: 60 * 60 * 12 }; // ثانیه

const sha = (s: string) => crypto.createHash("sha256").update(s).digest("hex");

export async function clientInfo() {
  const h = await headers();
  const ip = (h.get("x-real-ip") || h.get("x-forwarded-for")?.split(",")[0] || "").trim();
  return { ip, ua: (h.get("user-agent") || "").slice(0, 200) };
}

export async function createSession(kind: "customer" | "admin", userId: number) {
  const db = await getDb();
  const token = crypto.randomBytes(32).toString("base64url");
  const { ip, ua } = await clientInfo();
  await db.insert(schema.sessions).values({
    id: sha(token),
    kind,
    userId,
    expiresAt: new Date(Date.now() + AGE[kind] * 1000),
    ip,
    userAgent: ua,
  });
  (await cookies()).set(COOKIE[kind], token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: AGE[kind],
  });
  // پاک‌سازی نشست‌های منقضی
  await db.delete(schema.sessions).where(lt(schema.sessions.expiresAt, new Date()));
}

async function sessionUserId(kind: "customer" | "admin") {
  const token = (await cookies()).get(COOKIE[kind])?.value;
  if (!token) return null;
  const db = await getDb();
  const s = await db.query.sessions.findFirst({
    where: and(eq(schema.sessions.id, sha(token)), eq(schema.sessions.kind, kind), gt(schema.sessions.expiresAt, new Date())),
  });
  return s ? s.userId : null;
}

/** شناسهٔ نشست فعلی (هش توکن) — برای بستن «نشست‌های دیگر» پس از تغییر رمز. */
export async function currentSessionId(kind: "customer" | "admin") {
  const token = (await cookies()).get(COOKIE[kind])?.value;
  return token ? sha(token) : "";
}

export async function destroySession(kind: "customer" | "admin") {
  const jar = await cookies();
  const token = jar.get(COOKIE[kind])?.value;
  if (token) {
    const db = await getDb();
    await db.delete(schema.sessions).where(eq(schema.sessions.id, sha(token)));
  }
  jar.delete(COOKIE[kind]);
}

export async function getCustomer() {
  const id = await sessionUserId("customer");
  if (!id) return null;
  const db = await getDb();
  return (await db.query.customers.findFirst({ where: eq(schema.customers.id, id) })) ?? null;
}

export async function getAdmin() {
  const id = await sessionUserId("admin");
  if (!id) return null;
  const db = await getDb();
  const a = await db.query.admins.findFirst({ where: eq(schema.admins.id, id) });
  return a && a.isActive ? a : null;
}

export const ROLES = { owner: "مالک", manager: "مدیر فروشگاه", staff: "کارمند (سفارش و موجودی)" } as const;
export type Role = keyof typeof ROLES;

/** دسترسی بر اساس نقش. owner همه‌چیز؛ manager همه جز مدیران و تنظیمات حساس؛ staff سفارش‌ها و موجودی. */
export function can(role: string, area: "orders" | "catalog" | "content" | "marketing" | "settings" | "secure" | "admins") {
  if (role === "owner") return true;
  if (role === "manager") return area !== "admins" && area !== "secure";
  return area === "orders" || area === "catalog";
}

export const hashPassword = (pw: string) => argonHash(pw, { memoryCost: 19456, timeCost: 2, parallelism: 1 });
export const verifyPassword = (hash: string, pw: string) => argonVerify(hash, pw).catch(() => false);

/** true = از حد گذشته (درخواست رد شود). */
export async function rateLimited(key: string, limit: number, windowSec: number) {
  const db = await getDb();
  const now = new Date();
  const reset = new Date(Date.now() + windowSec * 1000);
  const rows = await db
    .insert(schema.rateLimits)
    .values({ key, count: 1, resetAt: reset })
    .onConflictDoUpdate({
      target: schema.rateLimits.key,
      set: {
        count: sql`CASE WHEN ${schema.rateLimits.resetAt} < ${now.toISOString()}::timestamptz THEN 1 ELSE ${schema.rateLimits.count} + 1 END`,
        resetAt: sql`CASE WHEN ${schema.rateLimits.resetAt} < ${now.toISOString()}::timestamptz THEN ${reset.toISOString()}::timestamptz ELSE ${schema.rateLimits.resetAt} END`,
      },
    })
    .returning({ count: schema.rateLimits.count });
  return (rows[0]?.count ?? 0) > limit;
}

/** کلید محرمانهٔ برنامه. در محیط اصلی بدون آن برنامه اجرا نمی‌شود. */
export function appSecret() {
  const s = process.env.APP_SECRET || "";
  if (s.length >= 32) return s;
  if (process.env.NODE_ENV === "production") throw new Error("APP_SECRET (حداقل ۳۲ کاراکتر) در /etc/aven/aven.env تنظیم نشده است");
  return "development-only-secret-not-for-production";
}

export const hashCode = (code: string, mobile: string) =>
  crypto.createHmac("sha256", appSecret()).update(`${mobile}:${code}`).digest("hex");

export const randomKey = (bytes = 16) => crypto.randomBytes(bytes).toString("hex");
