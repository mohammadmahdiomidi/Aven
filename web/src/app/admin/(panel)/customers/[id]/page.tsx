import { desc, eq } from "drizzle-orm";
import { notFound, redirect } from "next/navigation";
import { adminFor, requireAdmin } from "@/lib/admin";
import { getDb, schema } from "@/lib/db";
import { ORDER_STATUS, fa, jdate, jdatetime, toman } from "@/lib/format";
import { str } from "@/lib/form";
import { customerTier } from "@/lib/orders";
import { Flash, type SP } from "@/components/admin/Flash";

export const metadata = { title: "مشتری" };

async function saveNote(id: number, fd: FormData) {
  "use server";
  await adminFor("orders");
  const db = await getDb();
  await db.update(schema.customers).set({ note: str(fd, "note", 4000), name: str(fd, "name", 120) }).where(eq(schema.customers.id, id));
  redirect(`/admin/customers/${id}?ok=1`);
}

export default async function CustomerPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  await requireAdmin("orders");
  const id = Number((await params).id);
  const db = await getDb();
  const c = Number.isInteger(id) ? await db.query.customers.findFirst({ where: eq(schema.customers.id, id) }) : undefined;
  if (!c) notFound();
  const orders = await db.query.orders.findMany({ where: eq(schema.orders.customerId, id), orderBy: [desc(schema.orders.createdAt)], limit: 50 });
  const addrs = await db.query.addresses.findMany({ where: eq(schema.addresses.customerId, id) });
  const tier = await customerTier(id);
  const sz = c.sizes || {};
  return (
    <>
      <div className="ad-top"><h1>{c.name || "مشتری بی‌نام"} <span className="note ltr">{c.mobile}</span></h1></div>
      <Flash sp={await searchParams} />
      <div className="kpis">
        <div className="kpi"><span>خرید ۱۲ ماه اخیر</span><b>{toman(tier.spent)}</b></div>
        <div className="kpi"><span>سطح باشگاه</span><b>{tier.cur?.name ?? "—"}</b></div>
        <div className="kpi"><span>عضویت</span><b>{jdate(c.createdAt)}</b></div>
        <div className="kpi"><span>اندازه‌ها (قد/سینه/کمر/باسن)</span><b>{[sz.h, sz.b, sz.w, sz.hp].map((x) => (x ? fa(x) : "—")).join(" / ")}</b></div>
      </div>
      <div className="cols">
        <div className="box scroll">
          <h2>سفارش‌ها</h2>
          <table className="tbl">
            <tbody>
              {orders.map((o) => (
                <tr key={o.id}><td><a href={`/admin/orders/${o.id}`}>{o.number}</a></td><td>{jdatetime(o.createdAt)}</td><td><span className={`pill ${o.status}`}>{ORDER_STATUS[o.status]}</span></td><td className="num">{toman(o.total)}</td></tr>
              ))}
              {!orders.length && <tr><td className="note">بدون سفارش</td></tr>}
            </tbody>
          </table>
        </div>
        <div>
          <form className="box" action={saveNote.bind(null, c.id)} style={{ display: "grid", gap: 10 }}>
            <h2>پرونده</h2>
            <label className="f">نام<input className="in" name="name" defaultValue={c.name} /></label>
            <label className="f">یادداشت داخلی<textarea className="in" name="note" defaultValue={c.note} /></label>
            <div><button className="btn">ذخیره</button></div>
            {c.email && <p className="note ltr">{c.email}</p>}
          </form>
          <div className="box">
            <h2>نشانی‌ها</h2>
            {addrs.map((a) => <p key={a.id} className="note">{a.name} — {a.province}، {a.city}، {a.address} ({a.postcode})</p>)}
            {!addrs.length && <p className="note">نشانی ذخیره نشده.</p>}
          </div>
        </div>
      </div>
    </>
  );
}
