/** پیشنهاد هم‌زمان با تایپ در جست‌وجو (حداکثر ۶ محصول، سبک و سریع). */
import { listProducts } from "@/lib/catalog";
import { searchProductIds } from "@/lib/search";

export async function GET(req: Request) {
  const q = (new URL(req.url).searchParams.get("q") || "").slice(0, 80);
  if (q.trim().length < 2) return Response.json({ items: [] });
  const { ids } = await searchProductIds(q, 18);
  if (!ids.length) return Response.json({ items: [] }, { headers: { "Cache-Control": "private, max-age=30" } });
  const items = (await listProducts({ ids, limit: 18 }))
    .slice(0, 6)
    .map((p) => ({ name: p.name, slug: p.slug, image: p.image, price: p.price, category: p.category }));
  return Response.json({ items }, { headers: { "Cache-Control": "private, max-age=30" } });
}
