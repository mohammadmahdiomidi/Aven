import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCustomer } from "@/lib/auth";
import { getProductBySlug, listProducts, recommendSize } from "@/lib/catalog";
import { cleanHtml } from "@/lib/sanitize";
import { getSetting } from "@/lib/settings";
import { ProductGrid } from "@/components/shop/ProductCard";
import { ProductView } from "@/components/shop/ProductView";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const p = await getProductBySlug(decodeURIComponent((await params).slug));
  if (!p) return {};
  const desc = p.seoDescription || p.shortDescription;
  return {
    title: p.seoTitle || p.name,
    description: desc,
    openGraph: { type: "website", title: p.name, description: desc, images: p.gallery[0] ? [p.gallery[0].src] : ["/og-default.png"], locale: "fa_IR", siteName: "Aven Collection" },
  };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const p = await getProductBySlug(decodeURIComponent((await params).slug));
  if (!p) notFound();
  const [shop, sms, customer] = await Promise.all([getSetting("shop"), getSetting("sms"), getCustomer()]);
  const related = p.related.length ? await listProducts({ ids: p.related }) : (await listProducts({ category: p.categorySlug, limit: 5 })).filter((x) => x.id !== p.id).slice(0, 4);
  const rec = customer ? recommendSize(shop.sizeTable, customer.sizes) : "";
  const site = process.env.SITE_URL || "";
  const ld = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    description: p.shortDescription,
    image: p.gallery.map((g) => site + g.src),
    brand: { "@type": "Brand", name: "Aven Collection" },
    offers: {
      "@type": "Offer",
      priceCurrency: "IRR",
      price: p.price * 10,
      availability: p.variants.some((v) => v.stock > 0) ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      url: `${site}/p/${p.slug}`,
    },
  };
  return (
    <div className="w band pdp">
      <nav className="crumb" aria-label="مسیر صفحه">
        <a href="/">خانه</a> / {p.categorySlug && <><a href={`/c/${p.categorySlug}`}>{p.categoryName}</a> / </>}{p.name}
      </nav>
      <ProductView
        p={{ ...p, description: cleanHtml(p.description) }}
        sizeTable={shop.sizeTable}
        sizeNote={shop.sizeNote}
        shippingText={shop.shippingText}
        recSize={rec}
        lowStock={shop.lowStock}
        restock={shop.restockEnabled && sms.enabled && !!sms.restockTemplate}
        sizesLink={!customer || !rec}
      />
      {related.length > 0 && (
        <section className="related">
          <div className="sh"><h2>تکمیل استایل</h2></div>
          <ProductGrid items={related} />
        </section>
      )}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
    </div>
  );
}
