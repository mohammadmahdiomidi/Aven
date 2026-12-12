/**
 * شناسایی و پاک‌سازی فایل‌های رسانهٔ بدون ارجاع (Orphan Media).
 * فقط فایل‌هایی که بیش از ۲۴ ساعت از بارگذاریشان گذشته و در هیچ محصول، دسته، لوک‌بوک، مقاله، نظر یا تنظیمی استفاده نشده‌اند
 * قابل حذف‌اند تا آپلودهای نیمه‌کارهٔ مدیران دچار مشکل نشوند.
 */
import "server-only";
import { desc, eq } from "drizzle-orm";
import { getDb, schema } from "./db";
import { deleteMediaFiles, type MediaRow } from "./media";
import { getSetting } from "./settings";

const GRACE_MS = 24 * 3600_000;

export async function referencedMediaIds(): Promise<Set<number>> {
  const db = await getDb();
  const used = new Set<number>();
  const add = (id: number | null | undefined) => {
    if (typeof id === "number" && id > 0) used.add(id);
  };

  const [prods, cats, looks, posts, revs, home, giftCard, invoice] = await Promise.all([
    db.select({ images: schema.products.images, spin: schema.products.spin, detailImages: schema.products.detailImages, videoId: schema.products.videoId, modelId: schema.products.modelId, modelIosId: schema.products.modelIosId }).from(schema.products),
    db.select({ bannerId: schema.categories.bannerId }).from(schema.categories),
    db.select({ images: schema.looks.images }).from(schema.looks),
    db.select({ coverId: schema.posts.coverId }).from(schema.posts),
    db.select({ images: schema.reviews.images }).from(schema.reviews),
    getSetting("home"),
    getSetting("giftCard"),
    getSetting("invoice"),
  ]);

  for (const p of prods) {
    p.images.forEach(add);
    p.spin.forEach(add);
    p.detailImages.forEach(add);
    add(p.videoId);
    add(p.modelId);
    add(p.modelIosId);
  }
  for (const c of cats) add(c.bannerId);
  for (const l of looks) l.images.forEach((im) => add(im.mediaId));
  for (const p of posts) add(p.coverId);
  for (const r of revs) r.images.forEach(add);

  add(home.heroImageId);
  add(home.heroVideoId);
  add(home.giftImageId);
  add(home.storyImageId);
  home.instagramImages.forEach(add);
  add(giftCard.imageId);
  add(invoice.stampImageId);

  return used;
}

export async function mediaStats() {
  const db = await getDb();
  const [all, used] = await Promise.all([db.select().from(schema.media).orderBy(desc(schema.media.id)), referencedMediaIds()]);
  const cut = Date.now() - GRACE_MS;
  const orphans = all.filter((m) => !used.has(m.id) && m.createdAt.getTime() < cut);
  return {
    totalCount: all.length,
    totalBytes: all.reduce((a, m) => a + m.size, 0),
    orphanCount: orphans.length,
    orphanBytes: orphans.reduce((a, m) => a + m.size, 0),
    orphans: orphans.slice(0, 200),
  };
}

export async function purgeOrphanMedia(): Promise<{ deleted: number; freedBytes: number }> {
  const db = await getDb();
  const [all, used] = await Promise.all([db.select().from(schema.media), referencedMediaIds()]);
  const cut = Date.now() - GRACE_MS;
  const targets: MediaRow[] = all.filter((m) => !used.has(m.id) && m.createdAt.getTime() < cut);
  let deleted = 0;
  let freedBytes = 0;
  for (const m of targets) {
    await deleteMediaFiles(m);
    await db.delete(schema.media).where(eq(schema.media.id, m.id));
    deleted++;
    freedBytes += m.size;
  }
  return { deleted, freedBytes };
}
