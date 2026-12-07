/**
 * خواندن کاتالوگ برای فروشگاه: فهرست محصولات (با فیلتر)، محصول، دسته‌ها، رنگ‌ها.
 * خروجی‌ها «آمادهٔ نمایش» هستند (نشانی عکس‌ها، موجودی، برچسب‌ها).
 */
import "server-only";
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { getDb, schema } from "./db";
import { getMediaMap, imageUrl, srcSet } from "./media";
import { getSetting } from "./settings";
import { isExclusive, visibleSql, vipAccess, type VipAccess } from "./vip";

export type CardProduct = {
  id: number;
  slug: string;
  name: string;
  price: number;
  compareAtPrice: number | null;
  category: string;
  image: string;
  imageSet: string;
  hoverImage: string;
  badge: string;
  mediaLabel: string;
  inStock: boolean;
};

export async function getCategories(activeOnly = true) {
  const db = await getDb();
  return db.query.categories.findMany({
    where: activeOnly ? eq(schema.categories.isActive, true) : undefined,
    orderBy: [asc(schema.categories.sort), asc(schema.categories.id)],
  });
}

export async function getColors() {
  const db = await getDb();
  return db.query.colors.findMany({ orderBy: [asc(schema.colors.sort), asc(schema.colors.id)] });
}

type ListOpts = { category?: string; size?: string[]; sort?: string; q?: string; ids?: number[]; limit?: number; newOnly?: boolean; access?: VipAccess; exclusiveOnly?: boolean };

export async function listProducts(opts: ListOpts = {}): Promise<CardProduct[]> {
  const db = await getDb();
  const shop = await getSetting("shop");
  const where = [eq(schema.products.status, "active"), visibleSql(opts.access ?? (await vipAccess()))];
  if (opts.exclusiveOnly) where.push(sql`${schema.products.exclusiveUntil} > now()`);
  let cats = await getCategories(false);
  if (opts.category) {
    const c = cats.find((x) => x.slug === opts.category);
    if (!c) return [];
    where.push(eq(schema.products.categoryId, c.id));
  }
  if (opts.ids) {
    if (!opts.ids.length) return [];
    where.push(inArray(schema.products.id, opts.ids));
  }
  let searchOrder: number[] | null = null;
  if (opts.q) {
    const { ids } = await (await import("./search")).searchProductIds(opts.q);
    if (!ids.length) return [];
    where.push(inArray(schema.products.id, ids));
    searchOrder = ids;
  }
  if (opts.size?.length) {
    where.push(
      sql`exists (select 1 from ${schema.variants} v where v.product_id = "products"."id" and v.is_active and v.stock > 0 and v.size in ${opts.size})`,
    );
  }
  const order =
    opts.sort === "new"
      ? [desc(schema.products.createdAt)]
      : opts.sort === "price"
        ? [asc(schema.products.price)]
        : opts.sort === "price-desc"
          ? [desc(schema.products.price)]
          : [asc(schema.products.sort), desc(schema.products.createdAt)];

  const rows = await db.select().from(schema.products).where(and(...where)).orderBy(...order).limit(opts.limit ?? 200);
  if (!rows.length) return [];
  const stock = await db
    .select({ productId: schema.variants.productId, total: sql<number>`coalesce(sum(case when ${schema.variants.isActive} then ${schema.variants.stock} else 0 end),0)::int` })
    .from(schema.variants)
    .where(inArray(schema.variants.productId, rows.map((r) => r.id)))
    .groupBy(schema.variants.productId);
  const stockMap = new Map(stock.map((s) => [s.productId, Number(s.total)]));
  const mediaMap = await getMediaMap(rows.flatMap((r) => [r.images[0], r.images[1]]));
  cats = cats.length ? cats : [];
  const newCut = Date.now() - shop.newDays * 86400000;
  const privateLabel = (await getSetting("privateSale")).label;
  const list = rows.map((r) => {
    const img = mediaMap.get(r.images[0]);
    const hover = mediaMap.get(r.images[1]);
    const inStock = (stockMap.get(r.id) ?? 0) > 0;
    const isNew = r.isNew || r.createdAt.getTime() > newCut;
    return {
      id: r.id,
      slug: r.slug,
      name: r.name,
      price: r.price,
      compareAtPrice: r.compareAtPrice,
      category: cats.find((c) => c.id === r.categoryId)?.name ?? "",
      image: imageUrl(img, 800),
      imageSet: srcSet(img),
      hoverImage: imageUrl(hover, 800),
      badge: !inStock ? "ناموجود" : isExclusive(r) ? privateLabel : r.compareAtPrice && r.compareAtPrice > r.price ? "فروش ویژه" : isNew ? "جدید" : "",
      mediaLabel: r.spin.length >= 2 || r.modelId ? "۳۶۰°" : r.videoId ? "فیلم" : "",
      inStock,
    };
  });
  if (opts.newOnly) return list.filter((p) => p.badge === "جدید");
  if (opts.ids) return opts.ids.map((id) => list.find((p) => p.id === id)).filter((p): p is CardProduct => !!p);
  if (searchOrder && !opts.sort) return searchOrder.map((id) => list.find((p) => p.id === id)).filter((p): p is CardProduct => !!p);
  return list;
}

export async function getProductBySlug(slug: string, includeDraft = false) {
  const db = await getDb();
  const p = await db.query.products.findFirst({ where: eq(schema.products.slug, slug) });
  if (!p || (!includeDraft && p.status !== "active")) return null;
  const vars = await db.query.variants.findMany({ where: eq(schema.variants.productId, p.id), orderBy: [asc(schema.variants.id)] });
  const colors = await getColors();
  const cat = p.categoryId ? await db.query.categories.findFirst({ where: eq(schema.categories.id, p.categoryId) }) : null;
  const media = await getMediaMap([...p.images, ...p.spin, ...p.detailImages, p.videoId, p.modelId, p.modelIosId]);
  const shop = await getSetting("shop");
  const sizeOrder = (s: string) => {
    const i = shop.sizes.indexOf(s);
    return i < 0 ? 99 : i;
  };
  const activeVars = vars.filter((v) => v.isActive);
  const usedColors = colors.filter((c) => activeVars.some((v) => v.colorId === c.id));
  const sizes = [...new Set(activeVars.map((v) => v.size).filter(Boolean))].sort((a, b) => sizeOrder(a) - sizeOrder(b));
  const spinFrames = p.spin.map((id) => imageUrl(media.get(id), 1200)).filter(Boolean);
  return {
    ...p,
    categoryName: cat?.name ?? "",
    categorySlug: cat?.slug ?? "",
    gallery: p.images
      .map((id) => media.get(id))
      .filter(Boolean)
      .map((m) => ({ id: m!.id, src: imageUrl(m, 1200), srcSet: srcSet(m), thumb: imageUrl(m, 400), alt: m!.alt || p.name })),
    spinFrames,
    details: p.detailImages
      .map((id) => media.get(id))
      .filter(Boolean)
      .map((m) => ({ id: m!.id, src: imageUrl(m, 1600), srcSet: srcSet(m), thumb: imageUrl(m, 800), alt: m!.alt || `جزئیات ${p.name}` })),
    video: p.videoId && media.get(p.videoId) ? `/media/${media.get(p.videoId)!.path}` : "",
    model: p.modelId && media.get(p.modelId) ? `/media/${media.get(p.modelId)!.path}` : "",
    modelIos: p.modelIosId && media.get(p.modelIosId) ? `/media/${media.get(p.modelIosId)!.path}` : "",
    sizes,
    colors: usedColors.map((c) => ({ id: c.id, name: c.name, hex: c.hex })),
    variants: activeVars.map((v) => ({ id: v.id, size: v.size, colorId: v.colorId, stock: v.stock, price: v.price ?? p.price })),
    isNewBadge: p.isNew || p.createdAt.getTime() > Date.now() - shop.newDays * 86400000,
  };
}

export type ProductDetail = NonNullable<Awaited<ReturnType<typeof getProductBySlug>>>;

/** سایز پیشنهادی: کوچک‌ترین سایزی که سینه، کمر و باسن در آن جا شوند. */
export function recommendSize(table: { size: string; b: [number, number]; w: [number, number]; hp: [number, number] }[], m: { b?: number; w?: number; hp?: number }) {
  if (!m.b && !m.w && !m.hp) return "";
  for (const r of table) {
    if ((m.b ?? 0) <= r.b[1] && (m.w ?? 0) <= r.w[1] && (m.hp ?? 0) <= r.hp[1]) return r.size;
  }
  return table[table.length - 1]?.size ?? "";
}
