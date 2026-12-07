/**
 * آمار بازدید بدون کوکی و بدون سرویس خارجی: شمارش روزانه در جدول analytics_daily.
 * بازدیدکنندهٔ یکتا = هش روزانه از IP + مرورگر + APP_SECRET (قابل برگشت به شخص نیست و هر روز عوض می‌شود).
 * معیارها: visitor، view (صفحه)، product (بازدید محصول، key = شناسه)، cart، checkout، paid، source (key = منبع).
 */
import "server-only";
import crypto from "node:crypto";
import { sql } from "drizzle-orm";
import { appSecret } from "./auth";
import { getDb, schema } from "./db";

export const tehranDay = (d = new Date()) => new Date(d.getTime() + 3.5 * 3600000).toISOString().slice(0, 10);

export async function bump(metric: string, key = "", n = 1, day = tehranDay()) {
  const db = await getDb();
  await db
    .insert(schema.analyticsDaily)
    .values({ day, metric, key: key.slice(0, 80), count: n })
    .onConflictDoUpdate({ target: [schema.analyticsDaily.day, schema.analyticsDaily.metric, schema.analyticsDaily.key], set: { count: sql`${schema.analyticsDaily.count} + ${n}` } });
}

/** true اگر این بازدیدکننده امروز اولین بار است. */
export async function newVisitor(ip: string, ua: string) {
  const day = tehranDay();
  const hash = crypto.createHmac("sha256", appSecret()).update(`${day}|${ip}|${ua}`).digest("hex").slice(0, 32);
  const db = await getDb();
  const r = await db.insert(schema.analyticsVisitors).values({ hash, day }).onConflictDoNothing().returning({ h: schema.analyticsVisitors.hash });
  if (r.length && Math.random() < 0.02) await db.execute(sql`delete from ${schema.analyticsVisitors} where day < ${day}`);
  return r.length > 0;
}

const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|monitor|curl|wget|python|node-fetch/i;
export const isBot = (ua: string) => !ua || BOT.test(ua);
