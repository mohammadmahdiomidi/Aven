/** فید Google Merchant (RSS 2.0 با فضای نام g:) — /feed/google.xml */
import { and, eq, sql } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { getMediaMap, imageUrl } from "@/lib/media";

export const dynamic = "force-dynamic";
const x = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export async function GET(req: Request) {
  const site = (process.env.SITE_URL || new URL(req.url).origin).replace(/\/$/, "");
  const db = await getDb();
  const rows = await db
    .select({ p: schema.products, stock: sql<number>`(select coalesce(sum(v.stock),0)::int from ${schema.variants} v where v.product_id = "products"."id" and v.is_active)` })
    .from(schema.products)
    .where(and(eq(schema.products.status, "active"), sql`(${schema.products.exclusiveUntil} is null or ${schema.products.exclusiveUntil} <= now())`))
    .limit(5000);
  const media = await getMediaMap(rows.map((r) => r.p.images[0]));
  const items = rows
    .map(({ p, stock }) => {
      const sale = p.compareAtPrice && p.compareAtPrice > p.price;
      return `<item>
<g:id>${p.id}</g:id>
<title>${x(p.name)}</title>
<description>${x(p.shortDescription || p.name)}</description>
<link>${x(`${site}/p/${encodeURIComponent(p.slug)}`)}</link>
${p.images[0] ? `<g:image_link>${x(site + imageUrl(media.get(p.images[0]), 1200))}</g:image_link>` : ""}
<g:availability>${Number(stock) > 0 ? "in_stock" : "out_of_stock"}</g:availability>
<g:price>${(sale ? p.compareAtPrice! : p.price) * 10} IRR</g:price>
${sale ? `<g:sale_price>${p.price * 10} IRR</g:sale_price>` : ""}
<g:brand>Aven Collection</g:brand>
<g:condition>new</g:condition>
<g:google_product_category>Apparel &amp; Accessories &gt; Clothing</g:google_product_category>
</item>`;
    })
    .join("\n");
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
<channel>
<title>Aven Collection</title>
<link>${site}</link>
<description>Aven Collection products</description>
${items}
</channel>
</rss>`;
  return new Response(xml, { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=600" } });
}
