import { and, gte, inArray, sql } from "drizzle-orm";
import { requireAdmin } from "@/lib/admin";
import { tehranDay } from "@/lib/analytics";
import { getDb, schema } from "@/lib/db";
import { fa } from "@/lib/format";
import type { SP } from "@/components/admin/Flash";

export const metadata = { title: "آمار بازدید" };

export default async function Analytics({ searchParams }: { searchParams: SP }) {
  await requireAdmin("orders");
  const sp = await searchParams;
  const days = [7, 30, 90].includes(Number(sp.d)) ? Number(sp.d) : 30;
  const from = tehranDay(new Date(Date.now() - (days - 1) * 86400000));
  const db = await getDb();
  const a = schema.analyticsDaily;
  const totals = await db.select({ m: a.metric, n: sql<number>`sum(${a.count})::int` }).from(a).where(and(gte(a.day, from), inArray(a.metric, ["visitor", "view", "cart", "checkout", "paid"]))).groupBy(a.metric);
  const t = (m: string) => Number(totals.find((x) => x.m === m)?.n ?? 0);
  const series = await db.select({ d: a.day, n: sql<number>`sum(${a.count})::int` }).from(a).where(and(gte(a.day, from), sql`${a.metric} = 'visitor'`)).groupBy(a.day);
  const allDays = Array.from({ length: days }, (_, i) => tehranDay(new Date(Date.now() - (days - 1 - i) * 86400000)));
  const max = Math.max(1, ...series.map((x) => Number(x.n)));
  const prodViews = await db.select({ k: a.key, n: sql<number>`sum(${a.count})::int` }).from(a).where(and(gte(a.day, from), sql`${a.metric} = 'product'`)).groupBy(a.key).orderBy(sql`2 desc`).limit(15);
  const prodCarts = await db.select({ k: a.key, n: sql<number>`sum(${a.count})::int` }).from(a).where(and(gte(a.day, from), sql`${a.metric} = 'cart_product'`)).groupBy(a.key);
  const sold = await db
    .select({ k: sql<string>`${schema.orderItems.productId}::text`, n: sql<number>`sum(${schema.orderItems.qty})::int` })
    .from(schema.orderItems)
    .innerJoin(schema.orders, sql`${schema.orders.id} = ${schema.orderItems.orderId}`)
    .where(and(inArray(schema.orders.status, ["paid", "processing", "shipped", "delivered"]), gte(schema.orders.paidAt, new Date(`${from}T00:00:00+03:30`))))
    .groupBy(schema.orderItems.productId);
  const names = prodViews.length ? await db.select({ id: schema.products.id, name: schema.products.name }).from(schema.products).where(inArray(schema.products.id, prodViews.map((p) => Number(p.k)))) : [];
  const sources = await db.select({ k: a.key, n: sql<number>`sum(${a.count})::int` }).from(a).where(and(gte(a.day, from), sql`${a.metric} = 'source'`)).groupBy(a.key).orderBy(sql`2 desc`).limit(12);
  const steps: [string, number][] = [["بازدیدکننده", t("visitor")], ["افزودن به سبد", t("cart")], ["رفتن به پرداخت", t("checkout")], ["خرید", t("paid")]];
  const pct = (a: number, b: number) => (b ? `${fa(Math.round((a / b) * 1000) / 10)}٪` : "—");
  return (
    <>
      <div className="ad-top"><h1>آمار بازدید</h1></div>
      <div className="tabs">{[7, 30, 90].map((d) => <a key={d} href={`/admin/analytics?d=${d}`} aria-current={d === days ? "page" : undefined}>{fa(d)} روز</a>)}</div>
      <p className="note" style={{ marginTop: -6 }}>بدون کوکی و بدون سرویس خارجی (سریع و بدون نیاز به اجازهٔ کاربر). ربات‌ها شمرده نمی‌شوند. بازدیدکنندهٔ یکتا روزانه حساب می‌شود.</p>
      <div className="kpis">
        <div className="kpi"><span>بازدیدکننده</span><b>{fa(t("visitor"))}</b><span>{fa(t("view"))} صفحه‌دیدن</span></div>
        <div className="kpi"><span>نرخ تبدیل (خرید ÷ بازدیدکننده)</span><b>{pct(t("paid"), t("visitor"))}</b></div>
        <div className="kpi"><span>رها کردن سبد</span><b>{t("cart") ? pct(t("cart") - Math.min(t("cart"), t("paid")), t("cart")) : "—"}</b><span>از افزودن به سبد تا خرید</span></div>
      </div>
      <div className="box">
        <h2>مسیر خرید</h2>
        {steps.map(([l, n], i) => (
          <div key={l} className="row" style={{ marginBottom: 8 }}>
            <span style={{ width: 130 }}>{l}</span>
            <div style={{ flex: 1, background: "var(--tile)", borderRadius: 6, overflow: "hidden" }}>
              <div style={{ width: `${steps[0][1] ? Math.max(1, (n / steps[0][1]) * 100) : 0}%`, height: 26, background: "var(--an)" }} />
            </div>
            <b style={{ width: 70, textAlign: "end" }}>{fa(n)}</b>
            <span className="note" style={{ width: 90 }}>{i ? `${pct(n, steps[i - 1][1])} از قبلی` : ""}</span>
          </div>
        ))}
      </div>
      <div className="box">
        <h2>بازدیدکننده در روز</h2>
        <div style={{ display: "flex", alignItems: "flex-end", gap: 3, height: 120, direction: "ltr" }}>
          {allDays.map((d) => {
            const n = Number(series.find((x) => x.d === d)?.n ?? 0);
            return <div key={d} title={`${d}: ${n}`} style={{ flex: 1, height: Math.max(2, Math.round((n / max) * 116)), background: n ? "var(--an)" : "var(--line)", borderRadius: "3px 3px 0 0" }} />;
          })}
        </div>
      </div>
      <div className="cols">
        <div className="box scroll">
          <h2>محصولات پربازدید</h2>
          <table className="tbl">
            <thead><tr><th>محصول</th><th className="num">بازدید</th><th className="num">به سبد</th><th className="num">فروش</th><th className="num">تبدیل</th></tr></thead>
            <tbody>
              {prodViews.map((p) => {
                const c = Number(prodCarts.find((x) => x.k === p.k)?.n ?? 0);
                const s = Number(sold.find((x) => x.k === p.k)?.n ?? 0);
                return (
                  <tr key={p.k}>
                    <td><a href={`/admin/products/${p.k}`}>{names.find((n) => String(n.id) === p.k)?.name ?? `#${p.k}`}</a></td>
                    <td className="num">{fa(Number(p.n))}</td>
                    <td className="num">{fa(c)}</td>
                    <td className="num">{fa(s)}</td>
                    <td className="num">{pct(s, Number(p.n))}</td>
                  </tr>
                );
              })}
              {!prodViews.length && <tr><td colSpan={5} className="note">هنوز داده‌ای نیست.</td></tr>}
            </tbody>
          </table>
          <p className="note">بازدید زیاد و فروش کم یعنی چیزی مانع خرید است: قیمت، عکس، سایز یا موجودی.</p>
        </div>
        <div className="box scroll">
          <h2>منبع بازدیدکننده‌ها</h2>
          <table className="tbl">
            <tbody>
              {sources.map((s) => <tr key={s.k}><td>{s.k}</td><td className="num">{fa(Number(s.n))}</td></tr>)}
              {!sources.length && <tr><td className="note">—</td></tr>}
            </tbody>
          </table>
          <p className="note">فروش هر منبع: «بازاریابی › لینک‌های پیگیری».</p>
        </div>
      </div>
    </>
  );
}
