import { notFound } from "next/navigation";
import { getCategories } from "@/lib/catalog";
import { getMediaMap, imageUrl } from "@/lib/media";
import { Listing } from "@/components/shop/Listing";

export const dynamic = "force-dynamic";

async function getCat(slug: string) {
  return (await getCategories()).find((c) => c.slug === decodeURIComponent(slug));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const c = await getCat((await params).slug);
  return c ? { title: c.seoTitle || c.name, description: c.seoDescription || c.description, alternates:{ canonical: `/c/${c.slug}` } } : {};
}

export default async function CategoryPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const c = await getCat((await params).slug);
  if (!c) notFound();
  const sp = await searchParams;
  const banner = c.bannerId ? (await getMediaMap([c.bannerId])).get(c.bannerId) : undefined;
  return (
    <Listing
      category={c.slug}
      sp={sp}
      title={c.name}
      banner={
        banner ? (
          <header className="cat-banner">
            <img src={imageUrl(banner, 2400)} alt="" fetchPriority="high" />
            <div className="cb-tx">
              <h1>{c.name}</h1>
              {c.description && <p>{c.description}</p>}
            </div>
          </header>
        ) : undefined
      }
    />
  );
}
