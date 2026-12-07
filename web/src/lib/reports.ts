/** گزارش‌های فروش برای بازهٔ زمانی (بر اساس زمان پرداخت). */
import "server-only";
import { and, gte, inArray, lt, sql } from "drizzle-orm";
import { getDb, schema } from "./db";
import { parseJalali, toJalaliInput } from "./format";

const PAID = ["paid", "processing", "shipped", "delivered"];

export function range(from?: string, to?: string) {
  const end = (to && parseJalali(to, true)) || new Date();
  const start = (from && parseJalali(from)) || new Date(end.getTime() - 29 * 86400000);
  const s = parseJalali(toJalaliInput(start, false))!;
  return { start: s, end, from: toJalaliInput(s, false), to: toJalaliInput(end, false) };
}

export async function salesReport(start: Date, end: Date) {
  const db = await getDb();
  const o = schema.orders;
  const i = schema.orderItems;
  const win = and(inArray(o.status, PAID), gte(o.paidAt, start), lt(o.paidAt, end));
  const [sum] = await db
    .select({
      orders: sql<number>`count(*)::int`,
      revenue: sql<number>`coalesce(sum(${o.total}),0)::bigint`,
      discount: sql<number>`coalesce(sum(${o.discount}),0)::bigint`,
      shipping: sql<number>`coalesce(sum(${o.shippingCost}),0)::bigint`,
      gift: sql<number>`coalesce(sum(${o.giftCardAmount}),0)::bigint`,
      vat: sql<number>`coalesce(sum(${o.vat}),0)::bigint`,
      customers: sql<number>`count(distinct ${o.mobile})::int`,
    })
    .from(o)
    .where(win);
  const items = sql`(select i.* from ${i} i join ${o} oo on oo.id = i.order_id where oo.status in ('paid','processing','shipped','delivered') and oo.paid_at >= ${start.toISOString()}::timestamptz and oo.paid_at < ${end.toISOString()}::timestamptz)`;
  const q = async (by: string) =>
    (await db.execute(sql`select ${sql.raw(by)} as k, sum(x.qty)::int as units, sum(x.qty * x.price)::bigint as revenue from ${items} x group by 1 order by 3 desc limit 50`)) as unknown as { k: string; units: number; revenue: number }[];
  const rows = (r: unknown) => (Array.isArray(r) ? r : ((r as { rows?: unknown[] }).rows ?? [])) as { k: string; units: number; revenue: number }[];
  const [products, sizes, colors] = await Promise.all([q("x.name"), q("coalesce(nullif(x.size,''),'—')"), q("coalesce(nullif(x.color,''),'—')")]);
  const group = async (col: SQLCol) =>
    db
      .select({ k: sql<string>`${col}`, n: sql<number>`count(*)::int`, revenue: sql<number>`coalesce(sum(${o.total}),0)::bigint` })
      .from(o)
      .where(win)
      .groupBy(sql`1`)
      .orderBy(sql`3 desc`);
  const [provinces, channels, coupons, sources] = await Promise.all([group(o.province), group(o.channel), group(o.couponCode), group(o.source)]);
  const days = await db
    .select({ k: sql<string>`to_char(${o.paidAt} at time zone 'Asia/Tehran', 'YYYY-MM-DD')`, n: sql<number>`count(*)::int`, revenue: sql<number>`sum(${o.total})::bigint` })
    .from(o)
    .where(win)
    .groupBy(sql`1`)
    .orderBy(sql`1`);
  const [ret] = await db
    .select({ n: sql<number>`count(*)::int`, refund: sql<number>`coalesce(sum(${schema.returnRequests.refundAmount}),0)::bigint` })
    .from(schema.returnRequests)
    .where(and(gte(schema.returnRequests.createdAt, start), lt(schema.returnRequests.createdAt, end)));
  const num = <T extends Record<string, unknown>>(l: T[]) => l.map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, typeof v === "string" && k !== "k" ? Number(v) : v])) as T);
  return {
    sum: Object.fromEntries(Object.entries(sum).map(([k, v]) => [k, Number(v)])) as Record<keyof typeof sum, number>,
    products: num(rows(products)),
    sizes: num(rows(sizes)),
    colors: num(rows(colors)),
    provinces: num(provinces.map((r) => ({ k: r.k, units: r.n, revenue: Number(r.revenue) }))),
    channels: num(channels.map((r) => ({ k: ({ web: "سایت", instagram: "اینستاگرام", phone: "تلفن", store: "حضوری" } as Record<string, string>)[r.k] ?? r.k, units: r.n, revenue: Number(r.revenue) }))),
    sources: num(sources.map((r) => ({ k: r.k || "مستقیم / نامشخص", units: r.n, revenue: Number(r.revenue) }))),
    coupons: num(coupons.filter((r) => r.k).map((r) => ({ k: r.k, units: r.n, revenue: Number(r.revenue) }))),
    days: days.map((r) => ({ k: r.k, units: r.n, revenue: Number(r.revenue) })),
    returns: { n: Number(ret.n), refund: Number(ret.refund) },
  };
}
type SQLCol = typeof schema.orders.province | typeof schema.orders.channel | typeof schema.orders.couponCode | typeof schema.orders.source;
export type Report = Awaited<ReturnType<typeof salesReport>>;
export const TABLES = { sources: "منبع ورود (اینستاگرام، ترب، …)", products: "محصولات", sizes: "سایزها", colors: "رنگ‌ها", provinces: "استان‌ها", channels: "کانال فروش", coupons: "کدهای تخفیف", days: "روزها" } as const;
