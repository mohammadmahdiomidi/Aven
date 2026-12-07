"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { clientInfo, createSession, destroySession, rateLimited, verifyPassword } from "@/lib/auth";
import { logAdmin } from "@/lib/audit";
import { getDb, schema } from "@/lib/db";
import { openSecret, readToken, signToken, verifyTotp } from "@/lib/totp";

const TWO = "aven_2fa";

export async function login(fd: FormData) {
  const username = String(fd.get("username") || "").trim().toLowerCase();
  const password = String(fd.get("password") || "");
  const { ip } = await clientInfo();
  if ((await rateLimited(`adm:ip:${ip}`, 10, 900)) || (await rateLimited(`adm:u:${username}`, 8, 900))) redirect("/admin/login?e=rate");
  const db = await getDb();
  const a = await db.query.admins.findFirst({ where: eq(schema.admins.username, username) });
  const ok = a && a.isActive && (await verifyPassword(a.passwordHash, password));
  if (!ok) {
    await logAdmin(a?.id ?? null, "login.failed", username);
    redirect("/admin/login?e=1");
  }
  if (a.totpSecret) {
    // مرحلهٔ دوم: ۵ دقیقه فرصت برای وارد کردن کد اپ
    (await cookies()).set(TWO, signToken(String(a.id), 300), { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/admin", maxAge: 300 });
    redirect("/admin/login?step=2");
  }
  await finish(a.id);
}

export async function verify2fa(fd: FormData) {
  const jar = await cookies();
  const id = Number(readToken(jar.get(TWO)?.value || ""));
  if (!id) redirect("/admin/login?e=expired");
  const { ip } = await clientInfo();
  if ((await rateLimited(`adm2:${id}`, 6, 900)) || (await rateLimited(`adm:ip:${ip}`, 10, 900))) redirect("/admin/login?step=2&e=rate");
  const db = await getDb();
  const a = await db.query.admins.findFirst({ where: eq(schema.admins.id, id) });
  const secret = a?.totpSecret ? openSecret(a.totpSecret) : "";
  const step = a && a.isActive && secret ? verifyTotp(secret, String(fd.get("code") || ""), a.totpLastStep) : 0;
  if (!a || !step) {
    await logAdmin(id, "login.2fa_failed");
    redirect("/admin/login?step=2&e=code");
  }
  await db.update(schema.admins).set({ totpLastStep: step }).where(eq(schema.admins.id, a.id));
  jar.delete({ name: TWO, path: "/admin" });
  await finish(a.id);
}

async function finish(id: number) {
  const db = await getDb();
  await db.update(schema.admins).set({ lastLoginAt: new Date() }).where(eq(schema.admins.id, id));
  await createSession("admin", id);
  await logAdmin(id, "login");
  redirect("/admin");
}

export async function logout() {
  await destroySession("admin");
  redirect("/admin/login");
}
