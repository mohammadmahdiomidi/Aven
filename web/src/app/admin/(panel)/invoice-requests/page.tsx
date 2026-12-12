import { desc, eq, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { adminFor, requireAdmin } from "@/lib/admin";
import { logAdmin } from "@/lib/audit";
import { getDb, schema } from "@/lib/db";
import { fa, jdatetime, toman } from "@/lib/format";
import { str } from "@/lib/form";
import { addEvent } from "@/lib/orders";
import { getSetting } from "@/lib/settings";
import { sendSms } from "@/lib/sms";
import { Flash, type SP } from "@/components/admin/Flash";

export const metadata = { title: "فاکتور رسمی" };
const ST: Record<string, string> = { requested: "در انتظار", issued: "صادر شد", rejected: "رد شد" };

async function act(id: number, fd: FormData) {
  "use server";
  const a = await adminFor("orders");
  const db = await getDb();
  const r = await db.query.invoiceRequests.findFirst({ where: eq(schema.invoiceRequests.id, id) });
  if (!r) redirect("/admin/invoice-requests");
  const o = await db.query.orders.findFirst({ where: eq(schema.orders.id, r.orderId) });
  if (!o) redirect("/admin/invoice-requests");
  const op = str(fd, "op");
  const note = str(fd, "adminNote", 300);
  if (op === "issue") {
    const taxId = str(fd, "taxId", 60);
    await db.update(schema.invoiceRequests).set({ status: "issued", issuedAt: new Date(), adminNote: note }).where(eq(schema.invoiceRequests.id, id));
    if (taxId) await db.update(schema.orders).set({ taxId }).where(eq(schema.orders.id, o.id));
    await addEvent(o.id, `فاکتور رسمی صادر شد${taxId ? ` (شمارهٔ مالیاتی ${taxId})` : ""}`, a.id);
  } else if (op === "reject") {
    await db.update(schema.invoiceRequests).set({ status: "rejected", adminNote: note }).where(eq(schema.invoiceRequests.id, id));
    await addEvent(o.id, `درخواست فاکتور رسمی رد شد${note ? `: ${note}` : ""}`, a.id);
  }
  await logAdmin(a.id, "invoice.official", o.number, op);
  // اطلاع به مشتری: پیامک (الگوی وضعیت سفارش) و ایمیل (اگر داده)
  const s = await getSetting("sms");
  const label = op === "issue" ? "فاکتور رسمی صادر شد" : "درخواست فاکتور رسمی نیاز به اصلاح دارد";
  if (s.enabled && s.orderTemplate) await sendSms(o.mobile, s.orderTemplate, [o.number, label]);
  if (o.email) {
    const site = (process.env.SITE_URL || "").replace(/\/$/, "");
    const link = op === "issue" ? `${site}/invoice/${encodeURIComponent(o.number)}?key=${o.accessKey}&official=1` : `${site}/order/${encodeURIComponent(o.number)}?key=${o.accessKey}#official`;
    const { sendMail } = await import("@/lib/mail");
    await sendMail({
      to: o.email,
      orderId: o.id,
      subject: `${label} — سفارش ${o.number}`,
      text: `${label}.${note ? `\n${note}` : ""}\n${link}\n\nAven Collection`,
      html: `<div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;font-size:15px;line-height:2;color:#1A1A1A"><p>${label} (سفارش <b dir="ltr">${o.number}</b>).</p>${note ? `<p style="color:#6B6357">${note.replace(/</g, "&lt;")}</p>` : ""}<p><a href="${link}" style="display:inline-block;background:#1A1A1A;color:#F4EFE6;padding:10px 22px;text-decoration:none">${op === "issue" ? "مشاهده و چاپ فاکتور رسمی" : "اصلاح اطلاعات"}</a></p><p style="color:#8E867A;font-size:12px">Aven Collection</p></div>`,
    }).catch(() => null);
  }
  redirect(`/admin/invoice-requests?ok=${encodeURIComponent(op === "issue" ? "صادر شد و به مشتری اطلاع داده شد." : "رد شد و به مشتری اطلاع داده شد.")}`);
}

export default async function InvoiceRequests({ searchParams }: { searchParams: SP }) {
  await requireAdmin("orders");
  const sp = await searchParams;
  const status = sp.status && sp.status in ST ? sp.status : "requested";
  const db = await getDb();
  const rows = await db
    .select({ r: schema.invoiceRequests, o: schema.orders })
    .from(schema.invoiceRequests)
    .innerJoin(schema.orders, eq(schema.invoiceRequests.orderId, schema.orders.id))
    .where(eq(schema.invoiceRequests.status, status))
    .orderBy(desc(schema.invoiceRequests.createdAt))
    .limit(100);
  const counts = await db.select({ s: schema.invoiceRequests.status, n: sql<number>`count(*)::int` }).from(schema.invoiceRequests).groupBy(schema.invoiceRequests.status);
  const shop = await getSetting("shop");
  return (
    <>
      <div className="ad-top">
        <h1>درخواست‌های فاکتور رسمی</h1>
        <div className="row">
          <a className="btn lt" href={`/api/admin/invoice-requests/export?status=${status}`}>خروجی اکسل این بخش (CSV)</a>
          <a className="btn lt" href="/api/admin/invoice-requests/export?status=all">خروجی همه (مودیان)</a>
        </div>
      </div>
      <p className="note" style={{ marginTop: -8 }}>صورتحساب را در سامانهٔ مودیان (یا با شرکت معتمد) با اطلاعات زیر صادر کنید، شمارهٔ مالیاتی را وارد و «صادر شد» را بزنید. مشتری پیامک/ایمیل می‌گیرد و فاکتور رسمی (با اطلاعات خریدار و مالیات بر ارزش افزوده) را از صفحهٔ سفارش دریافت می‌کند.</p>
      <Flash sp={sp} />
      <div className="tabs">
        {Object.entries(ST).map(([k, v]) => (
          <a key={k} href={`/admin/invoice-requests?status=${k}`} aria-current={status === k ? "page" : undefined}>{v} <span className="note">{fa(counts.find((c) => c.s === k)?.n ?? 0)}</span></a>
        ))}
      </div>
      {rows.map(({ r, o }) => {
        const b = r.billing;
        return (
          <form key={r.id} className="box" action={act.bind(null, r.id)} style={{ display: "grid", gap: 10 }}>
            <div className="row">
              <span className={`pill ${b.type === "company" ? "shipped" : ""}`}>{b.type === "company" ? "حقوقی" : "حقیقی"}</span>
              <b>{b.name}</b>
              <a href={`/admin/orders/${o.id}`}>{o.number}</a>
              <span className="note">{toman(o.total)} · ارزش افزوده {toman(o.vat)} ({fa(shop.vatRate)}٪) · درخواست {jdatetime(r.createdAt)}</span>
            </div>
            <table className="tbl">
              <tbody>
                {b.type === "company" ? (
                  <>
                    <tr><td>شناسهٔ ملی</td><td className="ltr">{b.nationalId}</td></tr>
                    {b.registrationNo && <tr><td>شمارهٔ ثبت</td><td className="ltr">{b.registrationNo}</td></tr>}
                  </>
                ) : (
                  <tr><td>کد ملی</td><td className="ltr">{b.nationalCode}</td></tr>
                )}
                {b.economicCode && <tr><td>کد اقتصادی</td><td className="ltr">{b.economicCode}</td></tr>}
                <tr><td>کد پستی</td><td className="ltr">{b.postcode}</td></tr>
                <tr><td>نشانی</td><td>{b.address}</td></tr>
                {b.phone && <tr><td>تلفن</td><td className="ltr">{b.phone}</td></tr>}
              </tbody>
            </table>
            {r.status === "requested" ? (
              <div className="row">
                <input className="in ltr" name="taxId" placeholder="شمارهٔ مالیاتی سامانهٔ مودیان" defaultValue={o.taxId} style={{ maxWidth: 260 }} />
                <input className="in" name="adminNote" placeholder="یادداشت برای مشتری (مثلاً دلیل رد)" style={{ maxWidth: 300 }} />
                <button className="btn sm" name="op" value="issue">صادر شد</button>
                <button className="btn bad sm" name="op" value="reject">رد (نیاز به اصلاح)</button>
              </div>
            ) : (
              <p className="note" style={{ margin: 0 }}>
                {ST[r.status]}{r.issuedAt ? ` در ${jdatetime(r.issuedAt)}` : ""}{r.adminNote ? ` — ${r.adminNote}` : ""}{" "}
                {r.status === "issued" && <a href={`/invoice/${encodeURIComponent(o.number)}?key=${o.accessKey}&official=1`} target="_blank" rel="noopener">فاکتور رسمی ↗</a>}
              </p>
            )}
          </form>
        );
      })}
      {!rows.length && <div className="box note">موردی نیست.</div>}
    </>
  );
}
