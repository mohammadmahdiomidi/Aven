/** لینک سبد خرید آماده (برای مشاورهٔ تلگرام و دایرکت اینستاگرام): /b?items=12:1,15:2&src=instagram-dm */
import { priceCart } from "@/lib/pricing";
import { Restore } from "../r/[token]/restore";

export const dynamic = "force-dynamic";
export const metadata = { title: "سبد خرید آماده", robots: { index: false } };

export default async function PresetBag({ searchParams }: { searchParams: Promise<{ items?: string }> }) {
  const raw = (await searchParams).items || "";
  const parsed = raw
    .split(",")
    .map((part) => {
      const [v, q] = part.split(":");
      return { variantId: Number(v), qty: Math.max(1, Math.min(10, Number(q) || 1)) };
    })
    .filter((x) => Number.isInteger(x.variantId) && x.variantId > 0)
    .slice(0, 20);
  const p = parsed.length ? await priceCart(parsed) : null;
  const items = (p?.lines ?? [])
    .filter((l) => !l.problem || l.maxQty > 0)
    .map((l) => ({
      variantId: l.variantId,
      qty: Math.min(l.qty, Math.max(1, l.maxQty)),
      name: l.name,
      slug: l.slug,
      image: l.image,
      price: l.price,
      size: l.size,
      color: l.color,
    }));
  return <Restore items={items} />;
}
