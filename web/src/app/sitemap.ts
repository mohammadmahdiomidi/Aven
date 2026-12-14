import type { MetadataRoute } from "next";
import { and, eq, sql } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = process.env.SITE_URL || "http://localhost:3100";
  const db = await getDb();
  const posts = await db.select({ slug: schema.posts.slug, at: schema.posts.updatedAt }).from(schema.posts).where(eq(schema.posts.status, "published"));
  const looks = await db.select({ slug: schema.looks.slug }).from(schema.looks).where(eq(schema.looks.status, "published"));
  const gift = (await (await import("@/lib/settings")).getSetting("giftCard")).enabled;
  const [products, cats, pages] = await Promise.all([
    db.select({ slug: schema.products.slug, at: schema.products.updatedAt }).from(schema.products).where(and(eq(schema.products.status, "active"), sql`(${schema.products.exclusiveUntil} is null or ${schema.products.exclusiveUntil} <= now())`)),
    db.select({ slug: schema.categories.slug }).from(schema.categories).where(eq(schema.categories.isActive, true)),
    db.select({ slug: schema.pages.slug, at: schema.pages.updatedAt }).from(schema.pages).where(eq(schema.pages.status, "published")),
  ]);
  return [
    { url: `${site}/`, changeFrequency: "daily", priority: 1 },
    { url: `${site}/stylist`, changeFrequency: "weekly" },
    { url: `${site}/shop`, changeFrequency: "daily" },
    ...cats.map((c) => ({ url: `${site}/c/${c.slug}` })),
    ...products.map((p) => ({ url: `${site}/p/${encodeURIComponent(p.slug)}`, lastModified: p.at })),
    ...pages.map((p) => ({ url: `${site}/pages/${p.slug}`, lastModified: p.at })),
    ...(looks.length ? [{ url: `${site}/lookbook` }, ...looks.map((l) => ({ url: `${site}/lookbook/${encodeURIComponent(l.slug)}` }))] : []),
    ...(gift ? [{ url: `${site}/gift-card` }] : []),
    ...(posts.length ? [{ url: `${site}/journal` }, ...posts.map((p) => ({ url: `${site}/journal/${encodeURIComponent(p.slug)}`, lastModified: p.at }))] : []),
    { url: `${site}/why-aven` },
    { url: `${site}/consult` },
  ];
}
