import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCustomer } from "@/lib/auth";
import { getProductBySlug, listProducts, recommendSize } from "@/lib/catalog";
import { cleanHtml } from "@/lib/sanitize";
import { getSetting } from "@/lib/settings";
import { ProductGrid } from "@/components/shop/ProductCard";
import { ProductView } from "@/components/shop/ProductView";
import { RecentlyViewed } from "@/components/shop/Client";
import { Reviews } from "@/components/shop/Reviews";
import { JsonLd } from "@/components/JsonLd";
import { productReviews } from "@/lib/reviews";
import { canSee, isExclusive, vipAccess } from "@/lib/vip";
import { jdate } from "@/lib/format";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const p = await getProductBySlug(decodeURIComponent((await params).slug));
  if (!p) return {};
  if (p.exclusiveUntil && p.exclusiveUntil.getTime() > Date.now()) return { title: p.name, robots: { index: false } };
  const desc = p.seoDescription || p.shortDescription;
  return {
    title: p.seoTitle || p.name,
    description: desc,
    alternates: { canonical: `/p/${p.slug}` },
    openGraph: { type: "website", title: p.name, description: desc, images: p.gallery[0] ? [p.gallery[0].src] : ["/og-default.png"], locale: "fa_IR", siteName: "Aven Collection" },
  };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const p = await getProductBySlug(decodeURIComponent((await params).slug));
  if (!p) notFound();
  if (!canSee(await vipAccess(), p)) {
    const ps = await getSetting("privateSale");
    return (
      <div className="w band" style={{ maxWidth: 640, textAlign: "center" }}>
        {p.gallery[0] && <img src={p.gallery[0].src} alt="" style={{ width: 260, aspectRatio: "4/5", objectFit: "cover", filter: "blur(6px)", opacity: 0.7 }} />}
        <p className="en" style={{ color: "var(--an)", fontSize: 20, marginTop: 20 }}>{ps.label}</p>
        <h1 style={{ fontSize: 30 }}>{p.name}</h1>
        <p className="muted">{ps.text}</p>
        <p className="note">در دسترس همه از {jdate(p.exclusiveUntil)}</p>
        <div className="btns" style={{ justifyContent: "center" }}>
          <a className="btn" href={`/account?next=/p/${p.slug}`}>ورود اعضا</a>
          <a className="btn lt" href="/account/club">باشگاه مشتریان</a>
        </div>
      </div>
    );
  }
  const exclusive = isExclusive(p) ? (await getSetting("privateSale")).label : "";
  const [shop, sms, customer] = await Promise.all([getSetting("shop"), getSetting("sms"), getCustomer()]);
  const related = p.related.length ? await listProducts({ ids: p.related }) : (await listProducts({ category: p.categorySlug, limit: 5 })).filter((x) => x.id !== p.id).slice(0, 4);
  // محصولات مشابه: همان دسته، نزدیک‌ترین قیمت (فقط وقتی «تکمیل استایل» دستی انتخاب شده)
  const similar =
    p.related.length && p.categorySlug
      ? (await listProducts({ category: p.categorySlug, limit: 30 }))
          .filter((x) => x.id !== p.id && !p.related.includes(x.id))
          .sort((a, b) => Math.abs(a.price - p.price) - Math.abs(b.price - p.price))
          .slice(0, 4)
      : [];
  const rec = customer ? recommendSize(shop.sizeTable, customer.sizes) : "";
  const site = (process.env.SITE_URL || "").replace(/\/$/, "");
  const mk = await getSetting("marketing");
  const ret = await getSetting("returns");
  const cons = await getSetting("consult");
  const rv = mk.reviewsEnabled ? await productReviews(p.id) : null;
  const prices = p.variants.map((v) => v.price);
  const inStock = p.variants.some((v) => v.stock > 0);
  const ld = [
    {
      "@context": "https://schema.org",
      "@type": "Product",
      name: p.name,
      description: p.seoDescription || p.shortDescription,
      image: p.gallery.map((g) => site + g.src),
      sku: String(p.id),
      ...(p.fabric ? {material:p.fabric} : {}),
      ...(p.colors.length ? {color:p.colors.map(c=>c.name)} : {}),
      ...(p.sizes.length ? {size:p.sizes} : {}),
      url: `${site}/p/${p.slug}`,
      brand: { "@type": "Brand", name: "Aven Collection" },
      ...(p.categoryName ? { category: p.categoryName } : {}),
      offers: {
        "@type": "AggregateOffer",
        priceCurrency: "IRR",
        lowPrice: (prices.length ? Math.min(...prices) : p.price) * 10,
        highPrice: (prices.length ? Math.max(...prices) : p.price) * 10,
        offerCount: Math.max(1, p.variants.length),
        availability: inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
        itemCondition: "https://schema.org/NewCondition",
        url: `${site}/p/${p.slug}`,
      },
      ...(rv && rv.count
        ? {
            aggregateRating: { "@type": "AggregateRating", ratingValue: rv.avg, reviewCount: rv.count, bestRating: 5, worstRating: 1 },
            review: rv.list.slice(0, 5).map((r) => ({
              "@type": "Review",
              author: { "@type": "Person", name: r.name },
              datePublished: r.createdAt.slice(0, 10),
              reviewRating: { "@type": "Rating", ratingValue: r.rating, bestRating: 5 },
              reviewBody: r.text,
            })),
          }
        : {}),
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "خانه", item: `${site}/` },
        ...(p.categorySlug ? [{ "@type": "ListItem", position: 2, name: p.categoryName, item: `${site}/c/${p.categorySlug}` }] : []),
        { "@type": "ListItem", position: p.categorySlug ? 3 : 2, name: p.name, item: `${site}/p/${p.slug}` },
      ],
    },
  ];
  return (
    <div className="w band pdp" data-pid={p.id}>
      <nav className="crumb" aria-label="مسیر صفحه">
        <a href="/">خانه</a> / {p.categorySlug && <><a href={`/c/${p.categorySlug}`}>{p.categoryName}</a> / </>}{p.name}
      </nav>
      {exclusive && <p className="note" style={{ color: "var(--an)" }}>✦ {exclusive} — تا {jdate(p.exclusiveUntil)} فقط برای اعضای ویژه</p>}
      <ProductView
        p={{ ...p, description: cleanHtml(p.description) }}
        sizeTable={shop.sizeTable}
        sizeNote={shop.sizeNote}
        shippingText={shop.shippingText}
        consultHref={cons.enabled ? `/consult?p=${p.id}&n=${encodeURIComponent(p.name)}` : ""}
        freeExchange={ret.enabled && ret.freeExchange ? ret.freeExchangeText : ""}
        recSize={p.sizes.includes(rec) ? rec : ""}
        quickSize={shop.quickSize}
        lowStock={shop.lowStock}
        restock={shop.restockEnabled && sms.enabled && !!sms.restockTemplate}
        sizesLink={!customer || !rec}
      />
      {p.details.length > 0 && (
        <section className="details-gal">
          <div className="sh"><h2>جزئیات پارچه و دوخت</h2></div>
          <div className="dg">
            {p.details.map((d) => <a key={d.id} href={d.src} target="_blank" rel="noopener"><img src={d.thumb} srcSet={d.srcSet} sizes="(max-width: 700px) 50vw, 25vw" alt={d.alt} loading="lazy" /></a>)}
          </div>
        </section>
      )}
      {rv && rv.count > 0 && <Reviews r={rv} />}
      {related.length > 0 && (
        <section className="related">
          <div className="sh"><h2>تکمیل استایل</h2></div>
          <ProductGrid items={related} />
        </section>
      )}
      {similar.length > 0 && (
        <section className="related">
          <div className="sh"><h2>محصولات مشابه</h2></div>
          <ProductGrid items={similar} />
        </section>
      )}
      <RecentlyViewed current={{ id: p.id, slug: p.slug, name: p.name, image: p.gallery[0]?.thumb ?? "", price: p.price }} />
      <JsonLd data={ld} />
    </div>
  );
}
