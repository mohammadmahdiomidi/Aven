/** نشانگر آمار (از مرورگر): view | cart | checkout. بدون کوکی؛ ربات‌ها شمرده نمی‌شوند. */
import { clientInfo } from "@/lib/auth";
import { bump, isBot, newVisitor } from "@/lib/analytics";

export async function POST(req: Request) {
  try {
    const { ip, ua } = await clientInfo();
    if (isBot(ua)) return new Response(null, { status: 204 });
    const b = (await req.json().catch(() => ({}))) as { e?: string; p?: number; s?: string };
    if (b.e === "view") {
      if (await newVisitor(ip, ua)) {
        await bump("visitor");
        await bump("source", (b.s || "مستقیم").slice(0, 60));
      }
      await bump("view");
      if (Number(b.p) > 0) await bump("product", String(Number(b.p)));
    } else if (b.e === "cart") {
      await bump("cart");
      if (Number(b.p) > 0) await bump("cart_product", String(Number(b.p)));
    } else if (b.e === "checkout") await bump("checkout");
  } catch {}
  return new Response(null, { status: 204 });
}
