import { and, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { getAdmin } from "@/lib/auth";
import { listProducts } from "@/lib/catalog";
import { getDb, schema } from "@/lib/db";
import { getMediaMap, imageUrl, srcSet } from "@/lib/media";
import { ProductGrid } from "@/components/shop/ProductCard";
import { LookImage } from "./spots";

export const dynamic = "force-dynamic";

async function load(slug: string) {
  const db = await getDb();
  const admin = await getAdmin();
  return db.query.looks.findFirst({ where: admin ? eq(schema.looks.slug, slug) : and(eq(schema.looks.slug, slug), eq(schema.looks.status, "published")) });
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const l = await load(decodeURIComponent((await params).slug));
  if (!l) return {};
  const m = await getMediaMap([l.images[0]?.mediaId]);
  const c = m.get(l.images[0]?.mediaId ?? 0);
  return { title: `${l.title} — لوک‌بوک`, description: l.description.slice(0, 160), alternates: { canonical: `/lookbook/${l.slug}` }, openGraph: c ? { images: [imageUrl(c, 1200)] } : undefined };
}

export default async function Look({ params }: { params: Promise<{ slug: string }> }) {
  const l = await load(decodeURIComponent((await params).slug));
  if (!l) notFound();
  const ids = [...new Set(l.images.flatMap((i) => i.spots.map((s) => s.productId)))];
  const products = await listProducts({ ids });
  const m = await getMediaMap(l.images.map((i) => i.mediaId));
  return (
    <div className="w band look-pg">
      <header className="look-hd">
        {l.subtitle && <p className="en">{l.subtitle}</p>}
        <h1>{l.title}</h1>
        {l.description && <p className="muted">{l.description}</p>}
      </header>
      <div className="look-imgs">
        {l.images.map((im, i) => {
          const md = m.get(im.mediaId);
          if (!md) return null;
          return (
            <LookImage
              key={im.mediaId}
              src={imageUrl(md, 1600)}
              srcSet={srcSet(md)}
              alt={`${l.title} — ${i + 1}`}
              spots={im.spots.map((s) => ({ ...s, p: products.find((p) => p.id === s.productId) })).filter((s) => s.p).map((s) => ({ x: s.x, y: s.y, name: s.p!.name, price: s.p!.price, slug: s.p!.slug, image: s.p!.image }))}
            />
          );
        })}
      </div>
      {products.length > 0 && (
        <section className="related">
          <div className="sh"><h2>خرید این استایل</h2></div>
          <ProductGrid items={products} />
        </section>
      )}
    </div>
  );
}
