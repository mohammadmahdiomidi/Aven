import { asc, desc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin";
import { getDb, schema } from "@/lib/db";
import { ORDER_STATUS, fa, jdatetime, toman } from "@/lib/format";
import { Flash, type SP } from "@/components/admin/Flash";
import { markPaidManual, resendReceipt, updateOrder } from "../actions";
import { CopyLink } from "./copy";

export const metadata = { title: "سفارش" };

export default async function OrderPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  await requireAdmin("orders");
  const id = Number((await params).id);
  const sp = await searchParams;
  const db = await getDb();
  const o = Number.isInteger(id) ? await db.query.orders.findFirst({ where: eq(schema.orders.id, id) }) : undefined;
  if (!o) notFound();
  const items = await db.query.orderItems.findMany({ where: eq(schema.orderItems.orderId, id), orderBy: [asc(schema.orderItems.id)] });
  const events = await db.query.orderEvents.findMany({ where: eq(schema.orderEvents.orderId, id), orderBy: [desc(schema.orderEvents.id)] });
  const admins = await db.select({ id: schema.admins.id, name: schema.admins.name, u: schema.admins.username }).from(schema.admins);
  const who = (aid: number | null) => (aid ? admins.find((x) => x.id === aid)?.name || admins.find((x) => x.id === aid)?.u || "" : "");
  const inv = `/invoice/${encodeURIComponent(o.number)}?key=${o.accessKey}`;
  const ireq = await db.query.invoiceRequests.findFirst({ where: eq(schema.invoiceRequests.orderId, o.id) });
  return (
    <>
      <div className="ad-top">
        <h1>سفارش {o.number} <span className={`pill ${o.status}`} style={{ fontSize: 14, verticalAlign: "middle" }}>{ORDER_STATUS[o.status]}</span></h1>
        <div className="row">
          <a className="btn lt" href={inv} target="_blank" rel="noopener">فاکتور</a>
          <a className="btn lt" href={`${inv}&slip=1`} target="_blank" rel="noopener">برچسب ارسال</a>
        </div>
      </div>
      <Flash sp={sp} />
      <div className="cols">
        <div>
          <div className="box scroll">
            <h2>اقلام</h2>
            <table className="tbl">
              <tbody>
                {items.map((it) => (
                  <tr key={it.id}>
                    <td style={{ width: 56 }}>{it.image && <img src={it.image} alt="" />}</td>
                    <td>{it.productId ? <a href={`/admin/products/${it.productId}`}>{it.name}</a> : it.name}<div className="note">{[it.size && `سایز ${it.size}`, it.color].filter(Boolean).join(" · ")}</div></td>
                    <td className="num">{fa(it.qty)} × {toman(it.price)}</td>
                    <td className="num">{toman(it.price * it.qty)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <table className="tbl" style={{ marginTop: 10 }}>
              <tbody>
                <tr><td>جمع اقلام</td><td className="num">{toman(o.subtotal)}</td></tr>
                {o.discount > 0 && <tr><td>تخفیف {o.couponCode && <span className="pill">{o.couponCode}</span>} {o.promotion && <span className="note">{o.promotion}</span>} {o.referrerId ? <a className="note" href={`/admin/customers/${o.referrerId}`}>دعوت دوست</a> : null}</td><td className="num">− {toman(o.discount)}</td></tr>}
                <tr><td>ارسال ({o.shippingMethod || "—"})</td><td className="num">{o.shippingCost ? toman(o.shippingCost) : "رایگان"}</td></tr>
                {o.giftCardAmount > 0 && <tr><td>کارت هدیه <span className="pill ltr">{o.giftCardCode}</span></td><td className="num">− {toman(o.giftCardAmount)}</td></tr>}
                <tr><td><b>مبلغ پرداختی</b> <span className="note">(مالیات داخل مبلغ: {toman(o.vat)})</span></td><td className="num"><b>{toman(o.total)}</b></td></tr>
              </tbody>
            </table>
          </div>
          {(o.status === "pending_payment" || o.status === "failed") && (
            <div className="box" style={{ display: "grid", gap: 10 }}>
              <h2 style={{ margin: 0 }}>پرداخت این سفارش</h2>
              <CopyLink url={`${(process.env.SITE_URL || "").replace(/\/$/, "")}/pay/${encodeURIComponent(o.number)}?key=${o.accessKey}`} />
              <p className="note" style={{ margin: 0 }}>این لینک را در دایرکت/واتس‌اپ برای مشتری بفرستید؛ با پرداخت، سفارش خودکار «پرداخت‌شده» می‌شود.</p>
              <form action={markPaidManual.bind(null, o.id)} className="row">
                <input className="in" name="ref" placeholder="یا اگر کارت‌به‌کارت/نقد گرفته‌اید: شمارهٔ پیگیری" style={{ maxWidth: 360 }} />
                <button className="btn lt">ثبت پرداخت دستی</button>
              </form>
            </div>
          )}
          <form className="box" action={updateOrder.bind(null, o.id)}>
            <h2>مدیریت سفارش</h2>
            <div className="g2">
              <label className="f">وضعیت
                <select className="in" name="status" defaultValue={o.status}>
                  {Object.entries(ORDER_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
                <span className="h">با «لغو» یا «بازپرداخت»، موجودی خودکار برمی‌گردد. تغییر وضعیت به مشتری پیامک می‌شود.</span>
              </label>
              <label className="f">کد رهگیری پست<input className="in ltr" name="trackingCode" defaultValue={o.trackingCode} /></label>
              <label className="f">شمارهٔ مالیاتی (سامانهٔ مودیان)<input className="in ltr" name="taxId" defaultValue={o.taxId} /></label>
              <label className="f">یادداشت داخلی (مشتری نمی‌بیند)<textarea className="in" name="adminNote" defaultValue={o.adminNote} rows={2} /></label>
            </div>
            <p><button className="btn">ذخیره</button></p>
          </form>
          <div className="box">
            <h2>تاریخچه</h2>
            <ul className="timeline">
              {events.map((e) => (
                <li key={e.id}><time>{jdatetime(e.createdAt)}{e.adminId ? ` — ${who(e.adminId)}` : ""}</time>{e.message}</li>
              ))}
            </ul>
          </div>
        </div>
        <div>
          <div className="box">
            <h2>گیرنده</h2>
            <p style={{ margin: 0, lineHeight: 2 }}>
              <b>{o.name}</b><br />
              <span className="ltr" style={{ display: "inline-block" }}>{o.mobile}</span>{o.email && <> · <span className="ltr">{o.email}</span></>}<br />
              {o.province}، {o.city}<br />{o.address}<br />کد پستی: <span className="ltr">{o.postcode}</span>
            </p>
            {o.customerId && <p><a href={`/admin/customers/${o.customerId}`}>پروندهٔ مشتری ←</a></p>}
            {o.email && ["paid", "processing", "shipped", "delivered"].includes(o.status) && (
              <form action={resendReceipt.bind(null, o.id)}><button className="btn lt sm">ارسال رسید و فاکتور به ایمیل</button></form>
            )}
            {o.note && <p className="note">یادداشت مشتری: {o.note}</p>}
          </div>
          {ireq && (
            <div className="box">
              <h2>فاکتور رسمی</h2>
              <p style={{ margin: 0 }}>{ireq.billing.name} <span className="note">({ireq.billing.type === "company" ? "حقوقی" : "حقیقی"})</span> — <span className={`pill ${ireq.status === "issued" ? "on" : ireq.status === "rejected" ? "off" : "shipped"}`}>{ireq.status === "issued" ? "صادر شد" : ireq.status === "rejected" ? "رد شد" : "در انتظار"}</span></p>
              <p style={{ marginBottom: 0 }}><a href={`/admin/invoice-requests?status=${ireq.status}`}>مدیریت درخواست ←</a>{ireq.status === "issued" && <> · <a href={`${inv}&official=1`} target="_blank" rel="noopener">فاکتور رسمی ↗</a></>}</p>
            </div>
          )}
          {o.isGift && (
            <div className="box"><h2>🎁 ارسال به‌عنوان هدیه</h2><p style={{ margin: 0 }}>{o.giftNote || "بدون کارت پیام"}</p><p className="note">قیمت در بسته نباشد.</p></div>
          )}
          {o.reviewToken && (
            <div className="box">
              <h2>لینک نظر مشتری</h2>
              <CopyLink url={`${(process.env.SITE_URL || "").replace(/\/$/, "")}/review/${o.reviewToken}`} />
            </div>
          )}
          <div className="box">
            <h2>پرداخت</h2>
            <p style={{ margin: 0, lineHeight: 2 }} className="note">
              {o.source && <>منبع ورود: {o.source}{o.campaign && ` / ${o.campaign}`}<br /></>}
              کانال: {({ web: "سایت", instagram: "اینستاگرام", phone: "تلفن", store: "حضوری" } as Record<string, string>)[o.channel] ?? o.channel}<br />
              درگاه: {o.gateway || "—"}<br />
              پیگیری: <span className="ltr">{o.paymentRef || "—"}</span><br />
              زمان پرداخت: {jdatetime(o.paidAt) || "—"}<br />
              ثبت: {jdatetime(o.createdAt)}
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
