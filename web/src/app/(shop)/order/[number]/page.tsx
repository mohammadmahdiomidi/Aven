import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { getCustomer } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { jdatetime, ORDER_STATUS, toman } from "@/lib/format";

export const dynamic = "force-dynamic";
export const metadata = { title: "سفارش", robots: { index: false } };

/** صفحهٔ سفارش (پس از پرداخت یا از حساب کاربری). دسترسی با کلید سفارش یا صاحب سفارش. */
export default async function OrderPage({ params, searchParams }: { params: Promise<{ number: string }>; searchParams: Promise<{ key?: string }> }) {
  const { number } = await params;
  const { key } = await searchParams;
  const db = await getDb();
  const o = await db.query.orders.findFirst({ where: eq(schema.orders.number, decodeURIComponent(number)) });
  const me = await getCustomer();
  if (!o || !((key && key === o.accessKey) || (me && me.id === o.customerId))) notFound();
  const items = await db.query.orderItems.findMany({ where: eq(schema.orderItems.orderId, o.id) });
  const paid = ["paid", "processing", "shipped", "delivered"].includes(o.status);
  return (
    <div className="w band" style={{ maxWidth: 900 }}>
      <div className="thanks">
        {paid ? (
          <>
            <h1 style={{ fontSize: 30 }}>سفارش شما ثبت شد</h1>
            <p className="muted">کد سفارش <b className="ltr">{o.number}</b>. پیامک پیگیری برایتان ارسال می‌شود.</p>
          </>
        ) : o.status === "failed" || o.status === "pending_payment" ? (
          <>
            <h1 style={{ fontSize: 30 }}>پرداخت انجام نشد</h1>
            <p className="muted">اگر مبلغی از حسابتان کم شده، حداکثر تا ۷۲ ساعت برمی‌گردد. می‌توانید دوباره خرید کنید.</p>
            <a className="btn" href="/checkout">تلاش دوباره</a>
          </>
        ) : (
          <h1 style={{ fontSize: 30 }}>{ORDER_STATUS[o.status]}</h1>
        )}
      </div>
      <div className="row"><span>وضعیت</span><span className={`st ${o.status}`}>{ORDER_STATUS[o.status]}</span></div>
      <div className="row"><span>تاریخ</span><span>{jdatetime(o.createdAt)}</span></div>
      {o.trackingCode && <div className="row"><span>کد رهگیری مرسوله</span><span className="ltr">{o.trackingCode}</span></div>}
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
        {o.discount > 0 && <div className="row dis"><span>تخفیف ({o.couponCode})</span><span className="price">− {toman(o.discount)}</span></div>}
        <div className="row"><span>ارسال ({o.shippingMethod})</span><span className="price">{o.shippingCost ? toman(o.shippingCost) : "رایگان"}</span></div>
        <div className="row tot"><span>مبلغ کل</span><span className="price">{toman(o.total)}</span></div>
      </div>
      {o.isGift && <div className="gift-box"><b>ارسال به‌عنوان هدیه</b>{o.giftNote && `\n${o.giftNote}`}</div>}
      <div className="btns" style={{ marginTop: 28, justifyContent: "center" }}>
        {paid && <a className="btn lt" href={`/invoice/${o.number}?key=${o.accessKey}`} target="_blank" rel="noopener">مشاهده و چاپ فاکتور</a>}
        <a className="btn" href="/shop">ادامهٔ خرید</a>
      </div>
    </div>
  );
}
