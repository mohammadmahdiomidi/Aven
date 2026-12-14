import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { getCustomer } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { jdatetime, ORDER_STATUS, toman } from "@/lib/format";
import { getSetting } from "@/lib/settings";
import { OfficialInvoice } from "./official";
import { ClearPaidCart } from "@/components/shop/Client";

export const dynamic = "force-dynamic";
export const metadata = { title: "سفارش", robots: { index: false } };

/** صفحهٔ سفارش (پس از پرداخت یا از حساب کاربری). دسترسی با کلید سفارش یا صاحب سفارش. */
export default async function OrderPage({ params, searchParams }: { params: Promise<{ number: string }>; searchParams: Promise<{ key?: string; err?: string; ierr?: string }> }) {
  const { number } = await params;
  const { key, err, ierr } = await searchParams;
  const db = await getDb();
  const o = await db.query.orders.findFirst({ where: eq(schema.orders.number, decodeURIComponent(number)) });
  const me = await getCustomer();
  if (!o || !((key && key === o.accessKey) || (me && me.id === o.customerId))) notFound();
  const items = await db.query.orderItems.findMany({ where: eq(schema.orderItems.orderId, o.id) });
  const paid = ["paid", "processing", "shipped", "delivered"].includes(o.status);
  const method = o.trackingCode ? await db.query.shippingMethods.findFirst({ where: eq(schema.shippingMethods.name, o.shippingMethod) }) : undefined;
  const trackUrl = method?.trackingUrl ? method.trackingUrl.replace("{code}", encodeURIComponent(o.trackingCode)) : "";
  const steps = ["paid","processing","shipped","delivered"];
  const cards = paid ? await db.query.giftCards.findMany({ where: eq(schema.giftCards.orderId, o.id) }) : [];
  return (
    <div className="w band" style={{ maxWidth: 900 }}>
      <div className="thanks">
        {paid ? (
          <>
            <ClearPaidCart />
            <h1 style={{ fontSize: 30 }}>سفارش شما ثبت شد</h1>
            <p className="muted">کد سفارش <b className="ltr">{o.number}</b>. این صفحه را برای پیگیری نگه دارید.</p>
          </>
        ) : o.status === "failed" || o.status === "pending_payment" ? (
          <>
            <h1 style={{ fontSize: 30 }}>{o.status === "pending_payment" ? "در انتظار پرداخت" : "پرداخت انجام نشد"}</h1>
            {o.status === "failed" && <p className="muted">نگران نباشید؛ سفارش و سبد خریدتان سر جایش است و می‌توانید همین حالا دوباره پرداخت کنید. اگر مبلغی از حسابتان کم شده، حداکثر تا ۷۲ ساعت برمی‌گردد.</p>}
            {err === "stock" && <p className="err">متأسفانه بخشی از این سفارش دیگر موجود نیست. لطفاً با پشتیبانی تماس بگیرید.</p>}
            {err === "giftcard" && <p className="err">اعتبار کارت هدیهٔ استفاده‌شده در این سفارش تغییر کرده است؛ لطفاً سفارش تازه‌ای ثبت کنید.</p>}
            {err === "gateway" && <p className="err">اتصال به درگاه ممکن نشد؛ چند دقیقه بعد دوباره تلاش کنید.</p>}
            <a className="btn" href={`/pay/${o.number}?key=${o.accessKey}`}>{o.status === "failed" ? "دوباره پرداخت کن" : "پرداخت"} — {toman(o.total)}</a>
          </>
        ) : (
          <h1 style={{ fontSize: 30 }}>{ORDER_STATUS[o.status]}</h1>
        )}
      </div>
      {paid && !cards.length && <ol className="order-progress" aria-label="مراحل سفارش">
        {steps.map((status,i) => <li key={status} aria-current={status === o.status ? "step" : undefined} className={i <= steps.indexOf(o.status) ? "done" : ""}>{ORDER_STATUS[status]}</li>)}
      </ol>}
      {o.deliveryEstimate && o.status !== "delivered" && paid && <p className="note">برآورد تحویل هنگام سفارش — {o.deliveryEstimate}</p>}
      <div className="row"><span>وضعیت</span><span className={`st ${o.status}`}>{ORDER_STATUS[o.status]}</span></div>
      <div className="row"><span>تاریخ</span><span>{jdatetime(o.createdAt)}</span></div>
      {o.trackingCode && (
        <div className="row">
          <span>کد رهگیری مرسوله</span>
          <span>
            <span className="ltr">{o.trackingCode}</span>
            {trackUrl && <> · <a href={trackUrl} target="_blank" rel="noopener">رهگیری مرسوله ↗</a></>}
          </span>
        </div>
      )}
      <div style={{ marginTop: 20 }}>
        {items.map((it) => (
          <div className="li" key={it.id}>
            <div className="im">{it.image && <img src={it.image} alt="" />}</div>
            <div><span>{it.name}</span><small>{[it.size && `سایز ${it.size}`, it.color, `تعداد ${it.qty.toLocaleString("fa-IR")}`].filter(Boolean).join(" · ")}</small></div>
            <div className="price">{toman(it.price * it.qty)}</div>
          </div>
        ))}
      </div>
      <div style={{ maxWidth: 380, marginInlineStart: "auto", marginTop: 16 }}>
        <div className="row"><span>جمع کالاها</span><span className="price">{toman(o.subtotal)}</span></div>
        {o.discount > 0 && <div className="row dis"><span>تخفیف{[o.couponCode, o.promotion, o.referrerId ? "دعوت دوست" : ""].filter(Boolean).length ? ` (${[o.couponCode, o.promotion, o.referrerId ? "دعوت دوست" : ""].filter(Boolean).join("، ")})` : ""}</span><span className="price">− {toman(o.discount)}</span></div>}
        <div className="row"><span>ارسال ({o.shippingMethod})</span><span className="price">{o.shippingCost ? toman(o.shippingCost) : "رایگان"}</span></div>
        {o.giftCardAmount > 0 && <div className="row dis"><span>کارت هدیه</span><span className="price">− {toman(o.giftCardAmount)}</span></div>}
        <div className="row tot"><span>مبلغ پرداخت‌شده</span><span className="price">{toman(o.total)}</span></div>
      </div>
      {cards.length > 0 && (
        <div className="gift-box" style={{ textAlign: "center" }}>
          <b>کارت هدیهٔ شما صادر شد</b>
          {cards.map((c) => (
            <div key={c.id} style={{ marginTop: 10 }}>
              <span className="gift-code">{c.code}</span>
              <div className="note">{toman(c.initialAmount)} برای {c.recipientName} — کد با پیامک برای گیرنده فرستاده شد؛ می‌توانید خودتان هم برایش بفرستید.</div>
            </div>
          ))}
        </div>
      )}
      {o.isGift && <div className="gift-box"><b>ارسال به‌عنوان هدیه</b>{o.giftNote && `\n${o.giftNote}`}</div>}
      {paid && !cards.length && (await getSetting("invoice")).officialEnabled && (
        <OfficialInvoice order={o} back={`/order/${encodeURIComponent(o.number)}${key ? `?key=${key}` : ""}`} error={ierr?.slice(0, 300)} />
      )}
      <div className="btns" style={{ marginTop: 28, justifyContent: "center" }}>
        {paid && <a className="btn lt" href={`/invoice/${o.number}?key=${o.accessKey}`} target="_blank" rel="noopener">مشاهده و چاپ فاکتور</a>}
        {o.status === "delivered" && !cards.length && <a className="btn lt" href={`/returns/new?order=${o.number}&key=${o.accessKey}`}>مرجوعی / تعویض سایز</a>}
        <a className="btn" href="/shop">ادامهٔ خرید</a>
      </div>
    </div>
  );
}
