/** قیمت‌گذاری سبد در سرور (برای صفحهٔ تسویه‌حساب). */
import { clientInfo, getCustomer, rateLimited } from "@/lib/auth";
import { normalizeMobile } from "@/lib/format";
import { body, forbidden, json, sameOrigin } from "@/lib/http";
import { priceCart, type CartInput } from "@/lib/pricing";
import { readAttribution } from "@/lib/tracking";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return forbidden();
  const b = await body<{ items: CartInput; coupon?: string; giftCard?: string; province?: string; city?: string; shippingId?: number; mobile?: string }>(req);
  if (b.giftCard) {
    const { ip } = await clientInfo();
    if (await rateLimited(`gcq:${ip}`, 30, 3600)) b.giftCard = "";
  }
  const c = await getCustomer();
  const p = await priceCart(Array.isArray(b.items) ? b.items : [], {
    ref: (await readAttribution()).ref,
    coupon: b.coupon,
    giftCard: b.giftCard,
    province: b.province,
    city: b.city,
    shippingId: b.shippingId ? Number(b.shippingId) : null,
    customerId: c?.id ?? null,
    mobile: normalizeMobile(b.mobile || "") || c?.mobile,
  });
  return json(p);
}
