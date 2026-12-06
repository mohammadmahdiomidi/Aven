import { desc, gte, sql } from "drizzle-orm";
import { requireAdmin } from "@/lib/admin";
import { getDb, schema } from "@/lib/db";
import { fa, jdatetime, toman } from "@/lib/format";
import { getSetting } from "@/lib/settings";

export const metadata = { title: "سبدهای رهاشده" };

export default async function Carts() {
  await requireAdmin("marketing");
  const db = await getDb();
  const [m, s] = await Promise.all([getSetting("marketing"), getSetting("sms")]);
  const since = new Date(Date.now() - 30 * 86400000);
  const rows = await db.select().from(schema.carts).where(gte(schema.carts.updatedAt, since)).orderBy(desc(schema.carts.updatedAt)).limit(200);
  const [st] = await db
    .select({
      reminded: sql<number>`count(*) filter (where ${schema.carts.remindedAt} is not null)::int`,
      recovered: sql<number>`count(*) filter (where ${schema.carts.remindedAt} is not null and ${schema.carts.recoveredOrderId} is not null)::int`,
      value: sql<number>`coalesce(sum(${schema.carts.total}) filter (where ${schema.carts.recoveredOrderId} is null and jsonb_array_length(${schema.carts.items}) > 0),0)::bigint`,
    })
    .from(schema.carts)
    .where(gte(schema.carts.updatedAt, since));
  const ready = m.cartReminder && s.enabled && !!s.cartTemplate;
  return (
    <>
      <div className="ad-top"><h1>سبدهای رهاشده <span className="note">۳۰ روز اخیر</span></h1></div>
      {!ready && <div className="msg err">یادآوری خاموش است: «تنظیمات › یادآوری و نظرها» را روشن کنید و الگوی «یادآوری سبد» را در «تنظیمات › پیامک» وارد کنید.</div>}
      <div className="kpis">
        <div className="kpi"><span>یادآوری فرستاده شد</span><b>{fa(Number(st.reminded))}</b></div>
        <div className="kpi"><span>پس از یادآوری خرید کردند</span><b>{fa(Number(st.recovered))}</b><span>{Number(st.reminded) ? `${fa(Math.round((Number(st.recovered) / Number(st.reminded)) * 100))}٪` : ""}</span></div>
        <div className="kpi"><span>ارزش سبدهای باز</span><b>{toman(Number(st.value))}</b></div>
      </div>
      <div className="box scroll">
        <table className="tbl">
          <thead><tr><th>مشتری</th><th>آخرین تغییر</th><th className="num">اقلام</th><th className="num">مبلغ</th><th>وضعیت</th></tr></thead>
          <tbody>
            {rows.map((c) => (
              <tr key={c.id}>
                <td>{c.name || "—"}<div className="note ltr">{c.mobile}</div>{!c.recoveredOrderId && c.items.length > 0 && <a className="note ltr" href={`/r/${c.token}`} target="_blank" rel="noopener">/r/{c.token}</a>}</td>
                <td>{jdatetime(c.updatedAt)}</td>
                <td className="num">{fa(c.items.reduce((a, i) => a + i.qty, 0))}</td>
                <td className="num">{toman(c.total)}</td>
                <td>
                  {c.recoveredOrderId ? <a className="pill on" href={`/admin/orders/${c.recoveredOrderId}`}>خرید کرد</a> : c.remindedAt ? <span className="pill shipped">یادآوری {jdatetime(c.remindedAt)}</span> : <span className="pill">باز</span>}
                </td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={5} className="note">سبدی ثبت نشده. سبد وقتی ذخیره می‌شود که مشتری در صفحهٔ پرداخت موبایلش را وارد کند.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
