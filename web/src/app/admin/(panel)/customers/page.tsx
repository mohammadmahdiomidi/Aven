import { desc, ilike, or, sql } from "drizzle-orm";
import { requireAdmin } from "@/lib/admin";
import { getDb, schema } from "@/lib/db";
import { fa, jdate, toLatinDigits, toman } from "@/lib/format";
import { Pager, type SP } from "@/components/admin/Flash";

export const metadata = { title: "مشتری‌ها" };
const PER = 40;

export default async function Customers({ searchParams }: { searchParams: SP }) {
  await requireAdmin("orders");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const q = toLatinDigits(sp.q || "").trim();
  const db = await getDb();
  const spent = sql<number>`(select coalesce(sum(o.total),0)::bigint from ${schema.orders} o where o.customer_id = "customers"."id" and o.status in ('paid','processing','shipped','delivered'))`;
  const count = sql<number>`(select count(*)::int from ${schema.orders} o where o.customer_id = "customers"."id" and o.status in ('paid','processing','shipped','delivered'))`;
  const rows = await db
    .select({ c: schema.customers, spent, count })
    .from(schema.customers)
    .where(q ? or(ilike(schema.customers.mobile, `%${q}%`), ilike(schema.customers.name, `%${q}%`), ilike(schema.customers.email, `%${q}%`)) : undefined)
    .orderBy(sp.sort === "spent" ? desc(spent) : desc(schema.customers.createdAt))
    .limit(PER + 1)
    .offset((page - 1) * PER);
  return (
    <>
      <div className="ad-top"><h1>مشتری‌ها</h1></div>
      <form className="row" style={{ marginBottom: 12 }}>
        <input className="in" name="q" defaultValue={q} placeholder="موبایل، نام یا ایمیل" style={{ maxWidth: 320 }} />
        <select className="in" name="sort" defaultValue={sp.sort || ""} style={{ maxWidth: 200 }}>
          <option value="">جدیدترین</option>
          <option value="spent">بیشترین خرید</option>
        </select>
        <button className="btn lt">نمایش</button>
      </form>
      <div className="box scroll">
        <table className="tbl">
          <thead><tr><th>نام</th><th>موبایل</th><th>عضویت</th><th className="num">سفارش</th><th className="num">جمع خرید</th></tr></thead>
          <tbody>
            {rows.slice(0, PER).map(({ c, spent, count }) => (
              <tr key={c.id}>
                <td><a href={`/admin/customers/${c.id}`}>{c.name || "بی‌نام"}</a></td>
                <td className="ltr">{c.mobile}</td>
                <td>{jdate(c.createdAt)}</td>
                <td className="num">{fa(Number(count))}</td>
                <td className="num">{toman(Number(spent))}</td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={5} className="note">مشتری‌ای پیدا نشد.</td></tr>}
          </tbody>
        </table>
      </div>
      <Pager page={page} more={rows.length > PER} base={`/admin/customers?${new URLSearchParams({ ...(q ? { q } : {}), ...(sp.sort ? { sort: sp.sort } : {}) })}`} />
    </>
  );
}
