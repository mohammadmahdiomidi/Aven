import { and, desc, eq, ilike, or, sql } from "drizzle-orm";
import { requireAdmin } from "@/lib/admin";
import { getDb, schema } from "@/lib/db";
import { ORDER_STATUS, fa, jdatetime, toLatinDigits, toman } from "@/lib/format";
import { Pager, type SP } from "@/components/admin/Flash";

export const metadata = { title: "سفارش‌ها" };
const PER = 30;

export default async function Orders({ searchParams }: { searchParams: SP }) {
  await requireAdmin("orders");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const status = sp.status && sp.status in ORDER_STATUS ? sp.status : "";
  const q = toLatinDigits(sp.q || "").trim();
  const db = await getDb();
  const where = [];
  if (status) where.push(eq(schema.orders.status, status));
  else if (!sp.all) where.push(sql`(${schema.orders.status} <> 'pending_payment' or ${schema.orders.createdAt} > now() - interval '2 days')`);
  if (q) where.push(or(ilike(schema.orders.number, `%${q}%`), ilike(schema.orders.mobile, `%${q}%`), ilike(schema.orders.name, `%${q}%`))!);
  const rows = await db
    .select()
    .from(schema.orders)
    .where(where.length ? and(...where) : undefined)
    .orderBy(desc(schema.orders.createdAt))
    .limit(PER + 1)
    .offset((page - 1) * PER);
  const counts = await db.select({ s: schema.orders.status, n: sql<number>`count(*)::int` }).from(schema.orders).groupBy(schema.orders.status);
  const base = `/admin/orders?${new URLSearchParams({ ...(status ? { status } : {}), ...(q ? { q } : {}) })}`;
  return (
    <>
      <div className="ad-top"><h1>سفارش‌ها</h1></div>
      <div className="tabs">
        <a href="/admin/orders" aria-current={!status ? "page" : undefined}>همه</a>
        {Object.entries(ORDER_STATUS).map(([k, v]) => (
          <a key={k} href={`/admin/orders?status=${k}`} aria-current={status === k ? "page" : undefined}>
            {v} <span className="note">{fa(counts.find((c) => c.s === k)?.n ?? 0)}</span>
          </a>
        ))}
      </div>
      <form className="row" style={{ marginBottom: 12 }}>
        {status && <input type="hidden" name="status" value={status} />}
        <input className="in" name="q" defaultValue={q} placeholder="شمارهٔ سفارش، موبایل یا نام" style={{ maxWidth: 320 }} />
        <button className="btn lt">جست‌وجو</button>
        {!status && <span className="note">سفارش‌های پرداخت‌نشدهٔ قدیمی‌تر از ۲ روز پنهان‌اند (<a href="/admin/orders?all=1">نمایش همه</a>).</span>}
      </form>
      <form className="box scroll" action="/admin/labels" target="_blank">
        <div className="row" style={{ marginBottom: 10 }}>
          <button className="btn lt sm">چاپ برچسب ارسال برای انتخاب‌شده‌ها</button>
          <span className="note">برای چاپ برچسب چند سفارش با هم، تیک بزنید.</span>
        </div>
        <table className="tbl">
          <thead><tr><th></th><th>سفارش</th><th>تاریخ</th><th>مشتری</th><th>شهر</th><th>وضعیت</th><th className="num">مبلغ</th></tr></thead>
          <tbody>
            {rows.slice(0, PER).map((o) => (
              <tr key={o.id}>
                <td><input type="checkbox" name="id" value={o.id} defaultChecked={status === "paid" || status === "processing"} aria-label={`انتخاب ${o.number}`} /></td>
                <td><a href={`/admin/orders/${o.id}`}><b>{o.number}</b></a>{o.isGift && <span className="note"> 🎁</span>}{o.channel !== "web" && <span className="pill" style={{ marginInlineStart: 6 }}>{({ instagram: "اینستاگرام", phone: "تلفن", store: "حضوری" } as Record<string, string>)[o.channel] ?? o.channel}</span>}</td>
                <td>{jdatetime(o.createdAt)}</td>
                <td>{o.name}<div className="note ltr">{o.mobile}</div></td>
                <td>{o.province}، {o.city}</td>
                <td><span className={`pill ${o.status}`}>{ORDER_STATUS[o.status]}</span></td>
                <td className="num">{toman(o.total)}</td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={7} className="note">سفارشی پیدا نشد.</td></tr>}
          </tbody>
        </table>
      </form>
      <Pager page={page} more={rows.length > PER} base={base} />
    </>
  );
}
