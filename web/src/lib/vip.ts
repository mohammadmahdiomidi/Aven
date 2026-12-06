/**
 * فروش خصوصی: محصولی که exclusiveUntil آن نگذشته، فقط برای این‌ها دیده و خریدنی است:
 * - مدیران
 * - کسی که لینک /vip/<کد> را باز کرده (کوکی؛ با عوض کردن کد در پنل باطل می‌شود)
 * - مشتری‌ای که سطح باشگاهش حداقل exclusiveTier محصول است (اگر exclusiveTier خالی نباشد)
 */
import "server-only";
import crypto from "node:crypto";
import { cookies } from "next/headers";
import { sql, type SQL } from "drizzle-orm";
import { appSecret, getAdmin, getCustomer } from "./auth";
import { schema } from "./db";
import { customerTier } from "./orders";
import { getSetting } from "./settings";

export const VIP_COOKIE = "aven_vip";
export const vipCookieValue = (code: string) => crypto.createHmac("sha256", appSecret()).update(`vip:${code}`).digest("hex").slice(0, 32);

export type VipAccess = { all: boolean; tiers: string[] };

/** دسترسی بیننده (در هر درخواست یک بار حساب می‌شود). */
export async function vipAccess(): Promise<VipAccess> {
  if (await getAdmin()) return { all: true, tiers: [] };
  const ps = await getSetting("privateSale");
  const c = (await cookies()).get(VIP_COOKIE)?.value;
  if (ps.accessCode && c && c === vipCookieValue(ps.accessCode)) return { all: true, tiers: [] };
  const me = await getCustomer();
  if (!me) return { all: false, tiers: [] };
  const t = await customerTier(me.id);
  const sorted = [...t.tiers].sort((a, b) => a.min - b.min);
  const rank = sorted.findIndex((x) => x.key === t.cur?.key);
  return { all: false, tiers: sorted.slice(0, rank + 1).map((x) => x.key) };
}

/** شرط SQL «این محصول برای بیننده قابل دیدن است». */
export function visibleSql(a: VipAccess): SQL {
  if (a.all) return sql`true`;
  const p = schema.products;
  if (!a.tiers.length) return sql`(${p.exclusiveUntil} is null or ${p.exclusiveUntil} <= now())`;
  return sql`(${p.exclusiveUntil} is null or ${p.exclusiveUntil} <= now() or (${p.exclusiveTier} <> '' and ${p.exclusiveTier} in ${a.tiers}))`;
}

export function canSee(a: VipAccess, p: { exclusiveUntil: Date | null; exclusiveTier: string }) {
  if (!p.exclusiveUntil || p.exclusiveUntil.getTime() <= Date.now()) return true;
  return a.all || (!!p.exclusiveTier && a.tiers.includes(p.exclusiveTier));
}
export const isExclusive = (p: { exclusiveUntil: Date | null }) => !!p.exclusiveUntil && p.exclusiveUntil.getTime() > Date.now();
