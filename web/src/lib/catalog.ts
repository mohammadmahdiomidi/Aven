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
  fromPrice?: boolean;
  compareAtPrice: number | null;
  category: string;
  image: string;
  imageSet: string;
  hoverImage: string;
  badge: string;
  mediaLabel: string;
  inStock: boolean;
  colors: { name: string; hex: string }[]; // رنگ‌های موجود
  sizes: string[]; // سایزهای موجود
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

type ListOpts = {
  category?: string;
  size?: string[];
  available?: boolean;
  sort?: string;
  q?: string;
  ids?: number[];
  limit?: number;
  newOnly?: boolean;
  access?: VipAccess;
  exclusiveOnly?: boolean;
  occasion?: string;
  colors?: number[];
  fabric?: string;
  min?: number;
  max?: number;
};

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
  // همهٔ شرط‌ها باید روی همان ردیف موجودی برقرار باشند.
  const matchingStock = sql`from ${schema.variants} v where v.product_id = "products"."id" and v.is_active and v.stock > 0
      ${opts.min ? sql`and coalesce(v.price,"products"."price") >= ${opts.min}` : sql.empty()}
      ${opts.max ? sql`and coalesce(v.price,"products"."price") < ${opts.max}` : sql.empty()}
      ${opts.size?.length ? sql`and v.size in ${opts.size}` : sql.empty()}
      ${opts.colors?.length ? sql`and v.color_id in ${opts.colors}` : sql.empty()}
  `;
  if (opts.available || opts.size?.length || opts.colors?.length || opts.min || opts.max) {
    where.push(sql`exists (select 1 ${matchingStock})`);
  }
  const startingPrice = sql`coalesce((select min(coalesce(v.price,"products"."price")) ${matchingStock}),"products"."price")`;
  if (opts.occasion) where.push(sql`${schema.products.occasions} @> ${JSON.stringify([opts.occasion])}::jsonb`);
  if (opts.fabric) where.push(eq(schema.products.fabric, opts.fabric));
  const order =
    opts.sort === "new"
      ? [desc(schema.products.createdAt)]
      : opts.sort === "price"
        ? [asc(startingPrice), asc(schema.products.id)]
        : opts.sort === "price-desc"
          ? [desc(startingPrice), asc(schema.products.id)]
          : [asc(schema.products.sort), desc(schema.products.createdAt)];

  const rows = await db.select().from(schema.products).where(and(...where)).orderBy(...order).limit(opts.limit ?? 200);
  if (!rows.length) return [];
  const stock = await db
    .select({ productId: schema.variants.productId, total: sql<number>`coalesce(sum(case when ${schema.variants.isActive} then ${schema.variants.stock} else 0 end),0)::int` })
    .from(schema.variants)
    .where(inArray(schema.variants.productId, rows.map((r) => r.id)))
    .groupBy(schema.variants.productId);
  const stockMap = new Map(stock.map((s) => [s.productId, Number(s.total)]));
  // رنگ و سایزهای موجود برای کارت محصول
  const live = await db
    .select({ productId: schema.variants.productId, size: schema.variants.size, colorId: schema.variants.colorId, price: schema.variants.price })
    .from(schema.variants)
    .where(and(inArray(schema.variants.productId, rows.map((r) => r.id)), eq(schema.variants.isActive, true), sql`${schema.variants.stock} > 0`));
  const allColors = await getColors();
  const sizeIdx = (x: string) => (shop.sizes.indexOf(x) + 1 || 99);
  const mediaMap = await getMediaMap(rows.flatMap((r) => [r.images[0], r.images[1]]));
  cats = cats.length ? cats : [];
  const newCut = Date.now() - shop.newDays * 86400000;
  const privateLabel = (await getSetting("privateSale")).label;
  const list: CardProduct[] = rows.map((r) => {
    const img = mediaMap.get(r.images[0]);
    const hover = mediaMap.get(r.images[1]);
    const inStock = (stockMap.get(r.id) ?? 0) > 0;
    const variants = live.filter(v => v.productId === r.id);
    const matches = variants.filter(v => {
      const price = v.price ?? r.price;
      return (!opts.size?.length || opts.size.includes(v.size)) &&
        (!opts.colors?.length || (v.colorId !== null && opts.colors.includes(v.colorId))) &&
        (!opts.min || price >= opts.min) && (!opts.max || price < opts.max);
    });
    const price = matches.length ? Math.min(...matches.map(v => v.price ?? r.price)) : r.price;
    const isNew = r.isNew || r.createdAt.getTime() > newCut;
    return {
      id: r.id,
      slug: r.slug,
      name: r.name,
      price,
      fromPrice: matches.some(v => (v.price ?? r.price) > price),
      compareAtPrice: r.compareAtPrice,
      category: cats.find((c) => c.id === r.categoryId)?.name ?? "",
      image: imageUrl(img, 800),
      imageSet: srcSet(img),
      hoverImage: imageUrl(hover, 800),
      badge: !inStock ? "ناموجود" : isExclusive(r) ? privateLabel : r.compareAtPrice && r.compareAtPrice > price ? "فروش ویژه" : isNew ? "جدید" : "",
      mediaLabel: r.spin.length >= 2 ? "۳۶۰°" : r.videoId ? "فیلم" : "",
      inStock,
      colors: allColors
        .filter((c) => live.some((v) => v.productId === r.id && v.colorId === c.id))
        .map((c) => ({ name: c.name, hex: c.hex })),
      sizes: [...new Set(live.filter((v) => v.productId === r.id && v.size).map((v) => v.size))].sort((a, b) => sizeIdx(a) - sizeIdx(b)),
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
  const media = await getMediaMap([...p.images, ...p.spin, ...p.detailImages, p.videoId]);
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
  return "";
}

/** گزینه‌های فیلتر بر اساس محصولات فعال: جنس‌ها و رنگ‌هایی که واقعاً موجودند. */
export async function filterFacets() {
  const db = await getDb();
  const fabrics = await db
    .selectDistinct({ f: schema.products.fabric })
    .from(schema.products)
    .where(and(eq(schema.products.status, "active"), sql`${schema.products.fabric} <> ''`));
  const used = await db
    .selectDistinct({ id: schema.variants.colorId })
    .from(schema.variants)
    .innerJoin(schema.products, eq(schema.products.id, schema.variants.productId))
    .where(and(eq(schema.products.status, "active"), eq(schema.variants.isActive, true), sql`${schema.variants.stock} > 0`));
  const ids = new Set(used.map((u) => u.id));
  return { fabrics: fabrics.map((x) => x.f).sort(), colors: (await getColors()).filter((c) => ids.has(c.id)) };
}
