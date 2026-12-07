import { and, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { getAdmin } from "@/lib/auth";
import { listProducts } from "@/lib/catalog";
import { getDb, schema } from "@/lib/db";
import { jdate } from "@/lib/format";
import { getMediaMap, imageUrl, srcSet } from "@/lib/media";
import { cleanHtml } from "@/lib/sanitize";
import { JsonLd } from "@/components/JsonLd";
import { ProductGrid } from "@/components/shop/ProductCard";

export const dynamic = "force-dynamic";

async function load(slug: string) {
  const db = await getDb();
  const admin = await getAdmin();
  return db.query.posts.findFirst({ where: admin ? eq(schema.posts.slug, slug) : and(eq(schema.posts.slug, slug), eq(schema.posts.status, "published")) });
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const p = await load(decodeURIComponent((await params).slug));
  if (!p) return {};
  const c = p.coverId ? (await getMediaMap([p.coverId])).get(p.coverId) : undefined;
  return { title: p.title, description: p.seoDescription || p.excerpt, alternates: { canonical: `/journal/${p.slug}` }, openGraph: { type: "article", images: c ? [imageUrl(c, 1200)] : undefined } };
}

export default async function Post({ params }: { params: Promise<{ slug: string }> }) {
  const p = await load(decodeURIComponent((await params).slug));
  if (!p) notFound();
  const c = p.coverId ? (await getMediaMap([p.coverId])).get(p.coverId) : undefined;
  const products = p.products.length ? await listProducts({ ids: p.products }) : [];
  const site = (process.env.SITE_URL || "").replace(/\/$/, "");
  return (
    <article className="w band post">
      {p.status !== "published" && <p className="note">پیش‌نویس — فقط مدیر می‌بیند.</p>}
      <header>
        <small>{jdate(p.publishedAt)}</small>
        <h1>{p.title}</h1>
        {p.excerpt && <p className="muted">{p.excerpt}</p>}
      </header>
      {c && <img className="cover" src={imageUrl(c, 1600)} srcSet={srcSet(c)} sizes="(max-width: 900px) 100vw, 900px" alt="" />}
      <div className="rich prose" dangerouslySetInnerHTML={{ __html: cleanHtml(p.content) }} />
      {products.length > 0 && (
        <section className="related">
          <div className="sh"><h2>محصولات این مقاله</h2></div>
          <ProductGrid items={products} />
        </section>
      )}
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Article",
          headline: p.title,
          description: p.seoDescription || p.excerpt,
          datePublished: p.publishedAt?.toISOString(),
          dateModified: p.updatedAt.toISOString(),
          image: c ? [site + imageUrl(c, 1200)] : undefined,
          author: { "@type": "Organization", name: "Aven Collection" },
          publisher: { "@type": "Organization", name: "Aven Collection" },
          mainEntityOfPage: `${site}/journal/${p.slug}`,
        }}
      />
    </article>
  );
}
