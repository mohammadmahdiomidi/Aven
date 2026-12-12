import { and, asc, eq, gt, gte, inArray, sql } from "drizzle-orm";
import { requireAdmin } from "@/lib/admin";
import { tehranDay } from "@/lib/analytics";
import { getDb, schema } from "@/lib/db";
import { fa, toman } from "@/lib/format";
import { LinkBuilder } from "./builder";
import { CartLinkBuilder } from "./cart-builder";

export const metadata = { title: "لینک‌های پیگیری" };

export default async function Links() {
  await requireAdmin("marketing");
  const db = await getDb();
  const since = new Date(Date.now() - 30 * 86400000);
  const visits = await db
    .select({ k: schema.analyticsDaily.key, n: sql<number>`sum(${schema.analyticsDaily.count})::int` })
    .from(schema.analyticsDaily)
    .where(and(sql`${schema.analyticsDaily.metric} = 'source'`, gte(schema.analyticsDaily.day, tehranDay(since))))
    .groupBy(schema.analyticsDaily.key);
  const sales = await db
    .select({ k: schema.orders.source, c: schema.orders.campaign, n: sql<number>`count(*)::int`, s: sql<number>`coalesce(sum(${schema.orders.total}),0)::bigint` })
    .from(schema.orders)
    .where(and(inArray(schema.orders.status, ["paid", "processing", "shipped", "delivered"]), gte(schema.orders.paidAt, since)))
    .groupBy(schema.orders.source, schema.orders.campaign);
  const variants = await db
    .select({ id: schema.variants.id, name: schema.products.name, size: schema.variants.size, color: schema.colors.name, stock: schema.variants.stock })
    .from(schema.variants)
    .innerJoin(schema.products, eq(schema.variants.productId, schema.products.id))
    .leftJoin(schema.colors, eq(schema.variants.colorId, schema.colors.id))
    .where(and(eq(schema.products.status, "active"), eq(schema.variants.isActive, true), gt(schema.variants.stock, 0)))
    .orderBy(asc(schema.products.name));
  const keys = [...new Set([...visits.map((v) => v.k), ...sales.map((x) => x.k || "مستقیم")])];
  const rows = keys
    .map((k) => {
      const v = Number(visits.find((x) => x.k === k)?.n ?? 0);
      const ss = sales.filter((x) => (x.k || "مستقیم") === k);
      const n = ss.reduce((a, x) => a + Number(x.n), 0);
      return { k, v, n, s: ss.reduce((a, x) => a + Number(x.s), 0), camps: ss.filter((x) => x.c).map((x) => `${x.c} (${fa(Number(x.n))})`) };
    })
    .sort((a, b) => b.s - a.s || b.v - a.v);
  const site = (process.env.SITE_URL || "").replace(/\/$/, "");
  return (
    <>
      <div className="ad-top"><h1>لینک‌های پیگیری</h1></div>
      <p className="note" style={{ marginTop: -8 }}>برای هر پیج، استوری، اینفلوئنسر یا تبلیغ یک لینک جدا بسازید تا ببینید هر کدام چند بازدیدکننده و چقدر فروش آورده. خرید تا ۳۰ روز پس از کلیک به همان منبع نسبت داده می‌شود (آخرین منبع).</p>
      <LinkBuilder site={site} />
      <CartLinkBuilder site={site} variants={variants.map((v) => ({ ...v, color: v.color ?? "" }))} />
      <div className="box scroll">
        <h2>۳۰ روز اخیر</h2>
        <table className="tbl">
          <thead><tr><th>منبع</th><th className="num">بازدیدکننده</th><th className="num">خرید</th><th className="num">نرخ تبدیل</th><th className="num">فروش</th><th>کمپین‌ها</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.k}>
                <td>{r.k}</td>
                <td className="num">{fa(r.v)}</td>
                <td className="num">{fa(r.n)}</td>
                <td className="num">{r.v ? `${fa(Math.round((r.n / r.v) * 1000) / 10)}٪` : "—"}</td>
                <td className="num">{toman(r.s)}</td>
                <td className="note">{r.camps.join("، ")}</td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={6} className="note">هنوز داده‌ای نیست.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
