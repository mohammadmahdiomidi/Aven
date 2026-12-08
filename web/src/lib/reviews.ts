/** نظرهای مشتری: خواندن نظرهای تأییدشدهٔ محصول و خلاصهٔ امتیاز. */
import "server-only";
import { and, desc, eq, sql } from "drizzle-orm";
import { getDb, schema } from "./db";
import { getMediaMap, imageUrl } from "./media";

export const FIT: Record<string, string> = { small: "کمی کوچک", true: "اندازهٔ واقعی", large: "کمی بزرگ" };

export async function productReviews(productId: number, limit = 30) {
  const db = await getDb();
  const where = and(eq(schema.reviews.productId, productId), eq(schema.reviews.status, "approved"));
  const [sum] = await db
    .select({
      n: sql<number>`count(*)::int`,
      avg: sql<number>`coalesce(avg(${schema.reviews.rating}),0)::float`,
      small: sql<number>`count(*) filter (where ${schema.reviews.fit} = 'small')::int`,
      true_: sql<number>`count(*) filter (where ${schema.reviews.fit} = 'true')::int`,
      large: sql<number>`count(*) filter (where ${schema.reviews.fit} = 'large')::int`,
    })
    .from(schema.reviews)
    .where(where);
  const rows = await db.select().from(schema.reviews).where(where).orderBy(desc(schema.reviews.createdAt)).limit(limit);
  const media = await getMediaMap(rows.flatMap((r) => r.images));
  const fits = { small: Number(sum.small), true: Number(sum.true_), large: Number(sum.large) };
  const fitTotal = fits.small + fits.true + fits.large;
  const topFit = fitTotal ? (Object.entries(fits).sort((a, b) => b[1] - a[1])[0][0] as keyof typeof fits) : null;
  return {
    count: Number(sum.n),
    avg: Math.round(Number(sum.avg) * 10) / 10,
    fit: topFit ? { key: topFit, label: FIT[topFit], pct: Math.round((fits[topFit] / fitTotal) * 100) } : null,
    list: rows.map((r) => ({
      id: r.id,
      name: r.name,
      rating: r.rating,
      text: r.text,
      size: r.size,
      fit: FIT[r.fit] ?? "",
      reply: r.reply,
      createdAt: r.createdAt.toISOString(),
      images: r.images.map((i) => media.get(i)).filter(Boolean).map((m) => ({ thumb: imageUrl(m, 400), full: imageUrl(m, 1600) })),
    })),
  };
}
export type ProductReviews = Awaited<ReturnType<typeof productReviews>>;

/** نظرهای خوب اخیر برای صفحهٔ اول (۴ و ۵ ستاره، تأییدشده؛ با عکس در اولویت). */
export async function featuredReviews(limit = 3) {
  const db = await getDb();
  const rows = await db
    .select({ r: schema.reviews, name: schema.products.name, slug: schema.products.slug })
    .from(schema.reviews)
    .innerJoin(schema.products, eq(schema.products.id, schema.reviews.productId))
    .where(and(eq(schema.reviews.status, "approved"), sql`${schema.reviews.rating} >= 4`, sql`length(${schema.reviews.text}) >= 20`))
    .orderBy(sql`jsonb_array_length(${schema.reviews.images}) > 0 desc`, desc(schema.reviews.createdAt))
    .limit(limit);
  const media = await getMediaMap(rows.map((x) => x.r.images[0]));
  return rows.map(({ r, name, slug }) => ({
    id: r.id,
    name: r.name,
    rating: r.rating,
    text: r.text.length > 220 ? `${r.text.slice(0, 220)}…` : r.text,
    product: name,
    slug,
    image: imageUrl(media.get(r.images[0]), 600),
  }));
}
