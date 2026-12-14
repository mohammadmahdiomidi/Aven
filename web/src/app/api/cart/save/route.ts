/** ذخیرهٔ سبد در صفحهٔ پرداخت (با درخواست مشتری) برای یادآوری سبد رهاشده. */
import { clientInfo, getCustomer, rateLimited } from "@/lib/auth";
import { normalizeMobile } from "@/lib/format";
import { body, forbidden, json, sameOrigin } from "@/lib/http";
import { saveCart } from "@/lib/jobs";
import { priceCart, type CartInput } from "@/lib/pricing";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return forbidden();
  const { ip } = await clientInfo();
  if (await rateLimited(`cs:${ip}`, 60, 3600)) return json({ ok: false }, 429);
  const b = await body<{ consent?: boolean; mobile: string; name?: string; items: CartInput }>(req);
  if (b.consent !== true) return json({ ok: false }, 400);
  const mobile = normalizeMobile(b.mobile || "");
  if (!mobile || !Array.isArray(b.items)) return json({ ok: false }, 400);
  const c = await getCustomer();
  const p = await priceCart(b.items);
  await saveCart(mobile, String(b.name || "").trim().slice(0, 80), p.lines.map((l) => ({ variantId: l.variantId, qty: l.qty })), p.subtotal, c?.id ?? null);
  return json({ ok: true });
}
