/**
 * ایمیل «رسید خرید و فاکتور» با هویت Aven. HTML با استایل درون‌خطی و جدول (سازگار با Gmail و Outlook)، راست‌چین.
 * فاکتور کامل با مهر Aven در لینک «مشاهده و چاپ فاکتور» است (قابل ذخیره به PDF).
 */
import "server-only";
import { eq } from "drizzle-orm";
import { getDb, schema } from "./db";
import { jdate, ORDER_STATUS } from "./format";
import { addEvent } from "./orders";
import { getSetting } from "./settings";
import { sendMail } from "./mail";

const fa = (n: number) => n.toLocaleString("fa-IR");
const t = (n: number) => `${fa(n)} تومان`;
const e = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export async function receiptEmail(orderId: number) {
  const db = await getDb();
  const o = await db.query.orders.findFirst({ where: eq(schema.orders.id, orderId) });
  if (!o) throw new Error("سفارش پیدا نشد");
  const items = await db.query.orderItems.findMany({ where: eq(schema.orderItems.orderId, orderId) });
  const [inv, shop, store] = await Promise.all([getSetting("invoice"), getSetting("shop"), getSetting("store")]);
  const site = (process.env.SITE_URL || "").replace(/\/$/, "");
  const invoiceUrl = `${site}/invoice/${encodeURIComponent(o.number)}?key=${o.accessKey}`;
  const orderUrl = `${site}/order/${encodeURIComponent(o.number)}?key=${o.accessKey}`;
  const img = (u: string) => (u ? (u.startsWith("http") ? u : site + u) : "");
  const disc = [o.couponCode, o.promotion, o.referrerId ? "دعوت دوست" : ""].filter(Boolean).join("، ");
  const row = (l: string, v: string, strong = false) =>
    `<tr><td style="padding:6px 0;color:${strong ? "#1A1A1A" : "#6B6357"};font-size:${strong ? 16 : 14}px;${strong ? "font-weight:bold;" : ""}">${l}</td><td style="padding:6px 0;text-align:left;color:#1A1A1A;font-size:${strong ? 16 : 14}px;${strong ? "font-weight:bold;" : ""}white-space:nowrap">${v}</td></tr>`;
  const lines = items
    .map(
      (it) => `<tr>
  <td style="padding:12px 0;border-bottom:1px solid #EAE3D6;width:64px">${it.image ? `<img src="${e(img(it.image))}" width="56" height="70" alt="" style="display:block;width:56px;height:70px;object-fit:cover;background:#EAE3D6">` : ""}</td>
  <td style="padding:12px 12px;border-bottom:1px solid #EAE3D6;font-size:14px;color:#1A1A1A">${e(it.name)}<div style="color:#6B6357;font-size:12.5px">${e([it.size && `سایز ${it.size}`, it.color, `تعداد ${fa(it.qty)}`].filter(Boolean).join(" · "))}</div></td>
  <td style="padding:12px 0;border-bottom:1px solid #EAE3D6;text-align:left;white-space:nowrap;font-size:14px;color:#1A1A1A">${it.price ? t(it.price * it.qty) : "هدیه"}</td>
</tr>`,
    )
    .join("");
  const html = `<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>رسید سفارش ${e(o.number)}</title></head>
<body style="margin:0;padding:0;background:#F4EFE6;font-family:Vazirmatn,Tahoma,Arial,sans-serif;direction:rtl">
<div style="display:none;max-height:0;overflow:hidden">سفارش ${e(o.number)} پرداخت شد — ${t(o.total)}</div>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#F4EFE6"><tr><td align="center" style="padding:28px 12px">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:#FBF9F4;border:1px solid #DDD3C2">
  <tr><td style="background:#1A1A1A;padding:26px 24px;text-align:center">
    <div style="font-family:'Cormorant Garamond',Georgia,serif;font-style:italic;font-size:40px;line-height:1;color:#F4EFE6">Aven</div>
    <div style="font-family:Georgia,serif;letter-spacing:6px;font-size:10px;color:#B9A77F;margin-top:6px">COLLECTION</div>
  </td></tr>
  <tr><td style="padding:28px 28px 8px;text-align:center">
    <div style="font-size:22px;color:#1A1A1A">سپاس از خرید شما، ${e(o.name.split(" ")[0])}</div>
    <div style="font-size:14px;color:#6B6357;margin-top:8px">سفارش <b dir="ltr" style="color:#1A1A1A">${e(o.number)}</b> در ${jdate(o.paidAt ?? o.createdAt)} پرداخت شد و در حال آماده‌سازی است. کد رهگیری مرسوله را پیامک می‌کنیم.</div>
  </td></tr>
  <tr><td style="padding:16px 28px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0">${lines}</table></td></tr>
  <tr><td style="padding:0 28px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0">
    ${row("جمع کالاها", t(o.subtotal))}
    ${o.discount ? row(`تخفیف${disc ? ` (${e(disc)})` : ""}`, `− ${t(o.discount)}`) : ""}
    ${row(`ارسال (${e(o.shippingMethod || "—")})`, o.shippingCost ? t(o.shippingCost) : "رایگان")}
    ${o.giftCardAmount ? row("کارت هدیه", `− ${t(o.giftCardAmount)}`) : ""}
    <tr><td colspan="2" style="border-top:1px solid #DDD3C2;padding-top:4px"></td></tr>
    ${row("مبلغ پرداخت‌شده", t(o.total), true)}
    ${o.vat && shop.showVat ? row(`شامل مالیات بر ارزش افزوده ${fa(shop.vatRate)}٪`, t(o.vat)) : ""}
    ${o.paymentRef ? row("شمارهٔ پیگیری پرداخت", `<span dir="ltr">${e(o.paymentRef)}</span>`) : ""}
  </table></td></tr>
  <tr><td style="padding:22px 28px 6px;text-align:center">
    <a href="${e(invoiceUrl)}" style="display:inline-block;background:#1A1A1A;color:#F4EFE6;text-decoration:none;padding:13px 26px;font-size:15px;margin:4px">مشاهده و چاپ فاکتور</a>
    <a href="${e(orderUrl)}" style="display:inline-block;border:1px solid #1A1A1A;color:#1A1A1A;text-decoration:none;padding:12px 26px;font-size:15px;margin:4px">پیگیری سفارش</a>
  </td></tr>
  <tr><td style="padding:18px 28px;font-size:13px;color:#6B6357;line-height:1.9">
    <b style="color:#1A1A1A">ارسال به:</b> ${e(o.name)}، ${e(o.province)}، ${e(o.city)}، ${e(o.address)}${o.postcode ? ` — کد پستی <span dir="ltr">${e(o.postcode)}</span>` : ""}${o.isGift ? "<br>🎁 ارسال به‌عنوان هدیه (بدون قیمت در بسته)" : ""}
  </td></tr>
  <tr><td style="padding:16px 28px 26px;border-top:1px solid #EAE3D6;font-size:12px;color:#8E867A;text-align:center;line-height:1.9">
    ${e(inv.sellerName || store.name)}${store.instagram ? ` · Instagram: <a href="https://instagram.com/${e(store.instagram.replace(/^@/, ""))}" style="color:#7A6A48" dir="ltr">@${e(store.instagram.replace(/^@/, ""))}</a>` : ""}${store.telegram ? ` · Telegram: <a href="https://t.me/${e(store.telegram.replace(/^@/, ""))}" style="color:#7A6A48" dir="ltr">@${e(store.telegram.replace(/^@/, ""))}</a>` : ""}<br>
    <a href="${e(site)}" style="color:#7A6A48">${e(site.replace(/^https?:\/\//, ""))}</a><br>
    <span style="font-family:Georgia,serif;font-style:italic">Sewn with love, worn with confidence.</span>
  </td></tr>
</table>
</td></tr></table></body></html>`;
  const text = [
    `سپاس از خرید شما، ${o.name}`,
    `سفارش ${o.number} پرداخت شد (${jdate(o.paidAt ?? o.createdAt)}) — وضعیت: ${ORDER_STATUS[o.status]}`,
    "",
    ...items.map((it) => `- ${it.name} ${[it.size, it.color].filter(Boolean).join(" ")} × ${it.qty}: ${it.price ? t(it.price * it.qty) : "هدیه"}`),
    "",
    `مبلغ پرداخت‌شده: ${t(o.total)}${o.vat && shop.showVat ? ` (شامل ${t(o.vat)} مالیات)` : ""}`,
    `فاکتور: ${invoiceUrl}`,
    `پیگیری سفارش: ${orderUrl}`,
    "",
    "Aven Collection",
  ].join("\n");
  return { to: o.email, subject: `رسید خرید و فاکتور سفارش ${o.number} — Aven Collection`, html, text, orderId: o.id };
}

/** پس از پرداخت موفق (و دستی از پنل). */
export async function sendReceipt(orderId: number, adminId?: number) {
  const s = await getSetting("email");
  const m = await receiptEmail(orderId);
  if (!m.to) return { ok: false, detail: "مشتری ایمیل ثبت نکرده" };
  if (!s.enabled) return { ok: false, detail: "ایمیل خاموش است" };
  const r = await sendMail(m);
  await addEvent(orderId, r.ok ? `رسید و فاکتور به ${m.to} ایمیل شد` : `ایمیل رسید ارسال نشد: ${r.detail.slice(0, 150)}`, adminId);
  return r;
}
