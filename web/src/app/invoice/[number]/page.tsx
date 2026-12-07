import "@/styles/shop.css";
import { Stamp } from "@/components/Stamp";
import { getMediaMap, imageUrl } from "@/lib/media";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { getAdmin, getCustomer } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { fa, jdate, toman } from "@/lib/format";
import { getSetting } from "@/lib/settings";
import { Logo } from "@/components/Icons";
import { PrintButton } from "./print";

export const dynamic = "force-dynamic";
export const metadata = { title: "فاکتور", robots: { index: false } };

/**
 * فاکتور با هویت Aven (چاپ / ذخیره به PDF). ?slip=1 = برگهٔ بسته‌بندی بدون قیمت با متن کارت هدیه.
 * دسترسی: کلید سفارش، صاحب سفارش یا مدیر.
 */
export default async function Invoice({ params, searchParams }: { params: Promise<{ number: string }>; searchParams: Promise<{ key?: string; slip?: string; official?: string }> }) {
  const { number } = await params;
  const sp = await searchParams;
  const db = await getDb();
  const o = await db.query.orders.findFirst({ where: eq(schema.orders.number, decodeURIComponent(number)) });
  const [me, admin] = await Promise.all([getCustomer(), getAdmin()]);
  if (!o || !((sp.key && sp.key === o.accessKey) || (me && me.id === o.customerId) || admin)) notFound();
  const items = await db.query.orderItems.findMany({ where: eq(schema.orderItems.orderId, o.id) });
  const [inv, shop] = await Promise.all([getSetting("invoice"), getSetting("shop")]);
  const slip = sp.slip === "1";
  // فاکتور رسمی: فقط وقتی درخواست مشتری «صادر شد» (یا مدیر می‌بیند)
  const req = sp.official === "1" ? await db.query.invoiceRequests.findFirst({ where: eq(schema.invoiceRequests.orderId, o.id) }) : undefined;
  const official = !!req && (req.status === "issued" || !!admin);
  const b = req?.billing ?? {};
  const showVat = official || shop.showVat;
  const paid = ["paid", "processing", "shipped", "delivered"].includes(o.status);
  const stampImg = inv.stampImageId ? imageUrl((await getMediaMap([inv.stampImageId])).get(inv.stampImageId), 400) : "";
  return (
    <div style={{ background: "var(--iv)", minHeight: "100vh", padding: "24px 16px" }}>
      <style>{`.inv{background:var(--wh);border:1px solid var(--line);padding:clamp(20px,4vw,48px);position:relative;max-width:900px;margin:16px auto 40px}.inv::after{content:"";position:absolute;inset:10px;border:1px solid var(--ch);pointer-events:none}.ih{display:flex;justify-content:space-between;align-items:start;gap:20px;flex-wrap:wrap;padding-bottom:20px;border-bottom:1px solid var(--line);margin-bottom:20px}.parties{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px;margin-bottom:20px;font-size:14px;color:var(--mute)}.parties b{display:block;font-weight:500;color:var(--ink);margin-bottom:4px}.gift-card{margin:28px auto 0;max-width:460px;border:1px solid var(--ch);padding:28px;text-align:center;background:var(--iv);white-space:pre-line;font-size:17px}.bar{max-width:900px;margin:0 auto;display:flex;justify-content:space-between;gap:12px}.inv-foot{display:flex;justify-content:space-between;align-items:center;gap:16px;margin-top:20px;flex-wrap:wrap}.stamp-wrap{margin-inline-start:auto;margin-top:-30px;mix-blend-mode:multiply}@media print{.bar{display:none}.aven-stamp,.stamp-wrap img{print-color-adjust:exact;-webkit-print-color-adjust:exact}.inv{border:0;margin:0}body{background:#fff}@page{size:A4;margin:12mm}}@media(max-width:600px){.parties{grid-template-columns:1fr}}`}</style>
      <div className="bar"><PrintButton /><a className="btn lt" href="/">بازگشت به فروشگاه</a></div>
      <div className="inv">
        <div className="ih">
          <Logo href={null} />
          <div>
            <b style={{ fontSize: 20, fontWeight: 500 }}>{slip ? "برگهٔ بسته‌بندی" : official ? "صورتحساب رسمی فروش" : "صورتحساب فروش"}</b>
            <div className="note">شماره <span className="ltr">{o.number}</span><br />تاریخ {jdate(o.paidAt ?? o.createdAt)}{o.taxId && <><br />شمارهٔ مالیاتی <span className="ltr">{o.taxId}</span></>}</div>
          </div>
        </div>
        <div className="parties">
          <div>
            <b>فروشنده</b>{inv.sellerName}<br />
            {inv.address && <>{inv.address}<br /></>}
            {inv.postcode && <>کد پستی <span className="ltr">{inv.postcode}</span><br /></>}
            {inv.nationalId && <>شناسهٔ ملی <span className="ltr">{inv.nationalId}</span><br /></>}
            {inv.economicCode && <>کد اقتصادی <span className="ltr">{inv.economicCode}</span><br /></>}
            {inv.phone && <>تلفن <span className="ltr">{inv.phone}</span></>}
          </div>
          {official ? (
            <div>
              <b>خریدار ({b.type === "company" ? "حقوقی" : "حقیقی"})</b>{b.name}<br />
              {b.type === "company" ? (
                <>
                  {b.nationalId && <>شناسهٔ ملی <span className="ltr">{b.nationalId}</span><br /></>}
                  {b.registrationNo && <>شمارهٔ ثبت <span className="ltr">{b.registrationNo}</span><br /></>}
                </>
              ) : (
                b.nationalCode && <>کد ملی <span className="ltr">{b.nationalCode}</span><br /></>
              )}
              {b.economicCode && <>کد اقتصادی <span className="ltr">{b.economicCode}</span><br /></>}
              {b.address}<br />
              {b.postcode && <>کد پستی <span className="ltr">{b.postcode}</span></>}{b.phone && <> · تلفن <span className="ltr">{b.phone}</span></>}
            </div>
          ) : (
            <div>
              <b>{slip ? "گیرنده" : "خریدار"}</b>{o.name}<br />{o.province}، {o.city}، {o.address}<br />کد پستی <span className="ltr">{o.postcode}</span><br />موبایل <span className="ltr">{o.mobile}</span>
            </div>
          )}
        </div>
        <div className="scroll">
          <table className="table">
            <thead><tr><th>ردیف</th><th>شرح کالا</th><th className="num">تعداد</th>{!slip && <><th className="num">قیمت واحد</th><th className="num">مبلغ</th></>}</tr></thead>
            <tbody>
              {items.map((it, i) => (
                <tr key={it.id}>
                  <td>{fa(i + 1)}</td>
                  <td>{it.name}<div className="note">{[it.size && `سایز ${it.size}`, it.color].filter(Boolean).join("، ")}</div></td>
                  <td className="num">{fa(it.qty)}</td>
                  {!slip && <><td className="num">{toman(it.price)}</td><td className="num">{toman(it.price * it.qty)}</td></>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {slip ? (
          o.isGift && <div className="gift-card"><span className="logo" style={{ display: "block", direction: "ltr" }}><span className="lg">Aven</span></span>{o.giftNote || "هدیه‌ای برای شما"}</div>
        ) : (
          <div style={{ maxWidth: 380, marginInlineStart: "auto", marginTop: 16 }}>
            <div className="row"><span>جمع کالاها</span><span className="price">{toman(o.subtotal)}</span></div>
            {o.discount > 0 && <div className="row dis"><span>تخفیف{[o.couponCode, o.promotion, o.referrerId ? "دعوت دوست" : ""].filter(Boolean).length ? ` (${[o.couponCode, o.promotion, o.referrerId ? "دعوت دوست" : ""].filter(Boolean).join("، ")})` : ""}</span><span className="price">− {toman(o.discount)}</span></div>}
            <div className="row"><span>ارسال ({o.shippingMethod})</span><span className="price">{o.shippingCost ? toman(o.shippingCost) : "رایگان"}</span></div>
            {o.giftCardAmount > 0 && <div className="row dis"><span>کارت هدیه ({o.giftCardCode})</span><span className="price">− {toman(o.giftCardAmount)}</span></div>}
            <div className="row tot"><span>مبلغ پرداخت‌شده</span><span className="price">{toman(o.total)}</span></div>
            {official && o.vat > 0 && <div className="row note"><span>مبلغ بدون مالیات</span><span>{toman(o.total + o.giftCardAmount - o.vat)}</span></div>}
            {showVat && o.vat > 0 && <div className="row note"><span>{official ? "مالیات و عوارض بر ارزش افزوده" : "شامل مالیات بر ارزش افزوده"} {fa(shop.vatRate)}٪</span><span>{toman(o.vat)}</span></div>}
            {o.paymentRef && <div className="row note"><span>شمارهٔ پیگیری پرداخت</span><span className="ltr">{o.paymentRef}</span></div>}
          </div>
        )}
        <div className="inv-foot">
          <p className="note" style={{ margin: 0 }}>از خرید شما سپاسگزاریم. Sewn with love, worn with confidence.</p>
          {!slip && inv.stampEnabled && paid && (
            <div className="stamp-wrap">
              {stampImg ? <img src={stampImg} alt="مهر Aven Collection" style={{ width: 172, transform: "rotate(-6deg)" }} /> : <Stamp color={inv.stampColor} bottom={inv.stampText} date={jdate(o.paidAt ?? o.createdAt)} id={o.number} />}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
