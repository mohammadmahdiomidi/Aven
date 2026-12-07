/**
 * فید محصولات برای سایت‌های مقایسهٔ قیمت (ترب، ایمالز و…): /feed/products.json?page=1&size=100
 * قیمت‌ها به تومان. محصولات پیش‌نویس و فروش خصوصی در فید نمی‌آیند.
 */
import { and, asc, eq, sql } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { getMediaMap, imageUrl } from "@/lib/media";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const u = new URL(req.url);
  const site = (process.env.SITE_URL || u.origin).replace(/\/$/, "");
  const size = Math.max(1, Math.min(500, Number(u.searchParams.get("size")) || 100));
  const page = Math.max(1, Number(u.searchParams.get("page")) || 1);
  const db = await getDb();
  const where = and(eq(schema.products.status, "active"), sql`(${schema.products.exclusiveUntil} is null or ${schema.products.exclusiveUntil} <= now())`);
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.products).where(where);
  const rows = await db
    .select({
      p: schema.products,
      cat: schema.categories.name,
      stock: sql<number>`(select coalesce(sum(v.stock),0)::int from ${schema.variants} v where v.product_id = "products"."id" and v.is_active)`,
    })
    .from(schema.products)
    .leftJoin(schema.categories, eq(schema.products.categoryId, schema.categories.id))
    .where(where)
    .orderBy(asc(schema.products.id))
    .limit(size)
    .offset((page - 1) * size);
  const media = await getMediaMap(rows.map((r) => r.p.images[0]));
  return Response.json(
    {
      count: Number(n),
      max_pages: Math.max(1, Math.ceil(Number(n) / size)),
      page,
      currency: "IRT",
      products: rows.map(({ p, cat, stock }) => ({
        product_id: String(p.id),
        page_url: `${site}/p/${encodeURIComponent(p.slug)}`,
        title: p.name,
        price: p.price,
        old_price: p.compareAtPrice && p.compareAtPrice > p.price ? p.compareAtPrice : null,
        availability: Number(stock) > 0 ? "instock" : "outofstock",
        image_link: p.images[0] ? site + imageUrl(media.get(p.images[0]), 1200) : null,
        category: cat ?? "",
        brand: "Aven Collection",
      })),
    },
    { headers: { "Cache-Control": "public, max-age=600" } },
  );
}
