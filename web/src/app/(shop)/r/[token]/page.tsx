/** بازگرداندن سبد رهاشده از لینک پیامک: /r/<کد> */
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { priceCart } from "@/lib/pricing";
import { Restore } from "./restore";

export const dynamic = "force-dynamic";
export const metadata = { title: "سبد خرید شما", robots: { index: false } };

export default async function RestoreCart({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const db = await getDb();
  const c = await db.query.carts.findFirst({ where: eq(schema.carts.token, token.slice(0, 40)) });
  const p = c?.items.length ? await priceCart(c.items) : null;
  const items = (p?.lines ?? [])
    .filter((l) => !l.problem || l.maxQty > 0)
    .map((l) => ({ variantId: l.variantId, qty: Math.min(l.qty, Math.max(1, l.maxQty)), name: l.name, slug: l.slug, image: l.image, price: l.price, size: l.size, color: l.color }));
  return <Restore items={items} />;
}
