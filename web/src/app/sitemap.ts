import type { MetadataRoute } from "next";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = process.env.SITE_URL || "http://localhost:3100";
  const db = await getDb();
  const [products, cats, pages] = await Promise.all([
    db.select({ slug: schema.products.slug, at: schema.products.updatedAt }).from(schema.products).where(eq(schema.products.status, "active")),
    db.select({ slug: schema.categories.slug }).from(schema.categories).where(eq(schema.categories.isActive, true)),
    db.select({ slug: schema.pages.slug, at: schema.pages.updatedAt }).from(schema.pages).where(eq(schema.pages.status, "published")),
  ]);
  return [
    { url: `${site}/`, changeFrequency: "daily", priority: 1 },
    { url: `${site}/shop`, changeFrequency: "daily" },
    ...cats.map((c) => ({ url: `${site}/c/${c.slug}` })),
    ...products.map((p) => ({ url: `${site}/p/${encodeURIComponent(p.slug)}`, lastModified: p.at })),
    ...pages.map((p) => ({ url: `${site}/pages/${p.slug}`, lastModified: p.at })),
  ];
}
