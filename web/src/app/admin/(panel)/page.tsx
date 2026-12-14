import { and, desc, gte, inArray, lte, sql } from "drizzle-orm";
import { policies } from "@/lib/policies";
import { requireAdmin } from "@/lib/admin";
import { can } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { ORDER_STATUS, fa, jdatetime, toman } from "@/lib/format";
import { getSetting } from "@/lib/settings";

export const metadata = { title: "پیشخوان" };
const PAID = ["paid", "processing", "shipped", "delivered"];

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ denied?: string }> }) {
  const a = await requireAdmin();
  const { denied } = await searchParams;
  if (!can(a.role, "orders")) {
    return (
      <>
        <div className="ad-top"><h1>خوش آمدید</h1></div>
        {denied && <div className="msg err">به آن بخش دسترسی ندارید.</div>}
      </>
    );
  }
  const db = await getDb();
  const shop = await getSetting("shop");
  const store = await getSetting("store");
  const { missing } = await policies();
  const now = Date.now();
  const sum = async (from: number) => {
    const r = await db
      .select({ n: sql<number>`count(*)::int`, s: sql<number>`coalesce(sum(${schema.orders.total}),0)::bigint` })
      .from(schema.orders)
      .where(and(inArray(schema.orders.status, PAID), gte(schema.orders.paidAt, new Date(from))));
    return { n: Number(r[0].n), s: Number(r[0].s) };
  };
  // «امروز» از نیمه‌شب تهران
  const t = new Date(now + 3.5 * 3600000);
  const todayStart = Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate()) - 3.5 * 3600000;
  const [today, week, month] = await Promise.all([sum(todayStart), sum(now - 7 * 86400000), sum(now - 30 * 86400000)]);
  const toShip = await db.select({ n: sql<number>`count(*)::int` }).from(schema.orders).where(inArray(schema.orders.status, ["paid", "processing"]));
  const recent = await db.select().from(schema.orders).orderBy(desc(schema.orders.createdAt)).limit(8);
  const low = await db
    .select({ id: schema.variants.id, size: schema.variants.size, stock: schema.variants.stock, name: schema.products.name, pid: schema.products.id, color: schema.colors.name })
    .from(schema.variants)
    .innerJoin(schema.products, sql`${schema.variants.productId} = ${schema.products.id}`)
    .leftJoin(schema.colors, sql`${schema.variants.colorId} = ${schema.colors.id}`)
    .where(and(sql`${schema.products.status} = 'active'`, sql`${schema.variants.isActive}`, lte(schema.variants.stock, shop.lowStock)))
    .orderBy(schema.variants.stock)
    .limit(12);
  const waiting = await db.select({ n: sql<number>`count(*)::int` }).from(schema.restockRequests).where(sql`${schema.restockRequests.notifiedAt} is null`);
  // نمودار ۱۴ روز اخیر
  const days = await db
    .select({ d: sql<string>`to_char(${schema.orders.paidAt} at time zone 'Asia/Tehran', 'YYYY-MM-DD')`, s: sql<number>`sum(${schema.orders.total})::bigint` })
    .from(schema.orders)
    .where(and(inArray(schema.orders.status, PAID), gte(schema.orders.paidAt, new Date(now - 14 * 86400000))))
    .groupBy(sql`1`);
  const series = Array.from({ length: 14 }, (_, i) => {
    const d = new Date(todayStart + 3.5 * 3600000 - (13 - i) * 86400000).toISOString().slice(0, 10);
    return { d, s: Number(days.find((x) => x.d === d)?.s ?? 0) };
  });
  const max = Math.max(1, ...series.map((x) => x.s));

  return (
    <>
      <div className="ad-top"><h1>پیشخوان</h1></div>
      {denied && <div className="msg err">به آن بخش دسترسی ندارید.</div>}
      {can(a.role, "content") && missing.length > 0 && (
        <div className="msg err">پیش از فروش عمومی، متن این برگه‌ها را بررسی و منتشر کنید‌ — <a href="/admin/pages">{missing.map(m => m.label).join("، ")}</a></div>
      )}
      {store.comingSoon && <div className="msg err">سایت در حالت «به‌زودی» است و مشتری‌ها فروشگاه را نمی‌بینند. برای راه‌اندازی: تنظیمات › فروشگاه.</div>}
      <div className="kpis">
        <div className="kpi"><span>فروش امروز</span><b>{toman(today.s)}</b><span>{fa(today.n)} سفارش</span></div>
        <div className="kpi"><span>۷ روز اخیر</span><b>{toman(week.s)}</b><span>{fa(week.n)} سفارش</span></div>
        <div className="kpi"><span>۳۰ روز اخیر</span><b>{toman(month.s)}</b><span>میانگین سفارش {toman(month.n ? month.s / month.n : 0)}</span></div>
        <div className="kpi"><span>آمادهٔ ارسال</span><b>{fa(toShip[0].n)}</b><a className="note" href="/admin/orders?status=paid">دیدن سفارش‌ها ←</a></div>
        <div className="kpi"><span>منتظر موجودی</span><b>{fa(waiting[0].n)}</b><a className="note" href="/admin/restock">دیدن فهرست ←</a></div>
      </div>
      <div className="box">
        <h2>فروش ۱۴ روز اخیر</h2>
        <div style={{ display: "flex", alignItems: "flex-end", gap: 6, height: 140, direction: "ltr" }}>
          {series.map((x) => (
            <div key={x.d} title={`${x.d}: ${toman(x.s)}`} style={{ flex: 1, height: Math.max(3, Math.round((x.s / max) * 136)), background: x.s ? "var(--an)" : "var(--line)", borderRadius: "4px 4px 0 0" }} />
          ))}
        </div>
      </div>
      <div className="cols">
        <div className="box">
          <h2>آخرین سفارش‌ها</h2>
          <div className="scroll">
            <table className="tbl">
              <thead><tr><th>سفارش</th><th>مشتری</th><th>وضعیت</th><th className="num">مبلغ</th></tr></thead>
              <tbody>
                {recent.map((o) => (
                  <tr key={o.id}>
                    <td><a href={`/admin/orders/${o.id}`}>{o.number}</a><div className="note">{jdatetime(o.createdAt)}</div></td>
                    <td>{o.name}</td>
                    <td><span className={`pill ${o.status}`}>{ORDER_STATUS[o.status]}</span></td>
                    <td className="num">{toman(o.total)}</td>
                  </tr>
                ))}
                {!recent.length && <tr><td colSpan={4} className="note">هنوز سفارشی ثبت نشده است.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
        <div className="box">
          <h2>موجودی کم</h2>
          {low.map((v) => (
            <div key={v.id} className="row" style={{ justifyContent: "space-between", padding: "6px 0", borderBottom: "1px solid var(--line)" }}>
              <a href={`/admin/products/${v.pid}`}>{v.name} <span className="note">{[v.size, v.color].filter(Boolean).join(" / ")}</span></a>
              <span className={`pill ${v.stock <= 0 ? "off" : ""}`}>{v.stock <= 0 ? "تمام شد" : fa(v.stock)}</span>
            </div>
          ))}
          {!low.length && <p className="note">همه چیز موجود است.</p>}
          <p><a className="btn lt sm" href="/admin/inventory">مدیریت موجودی</a></p>
        </div>
      </div>
    </>
  );
}
