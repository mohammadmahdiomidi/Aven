/**
 * رسانه: ذخیرهٔ فایل‌های بارگذاری‌شده در UPLOAD_DIR و ساخت اندازه‌های WebP برای عکس‌ها.
 * - عکس: اصل فایل + WebP در عرض‌های ۴۰۰، ۸۰۰، ۱۲۰۰، ۱۶۰۰ (و ۲۴۰۰ برای بنرها).
 * - فیلم (MP4/WebM) و مدل سه‌بعدی (GLB/USDZ): همان فایل.
 * نشانی عمومی: /media/<path> (روی سرور Nginx مستقیم از دیسک می‌دهد؛ در توسعه src/app/media/[...path]).
 */
import "server-only";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { inArray } from "drizzle-orm";
import { getDb, schema } from "./db";

export const UPLOAD_DIR = path.resolve(/*turbopackIgnore: true*/ process.env.UPLOAD_DIR || "./uploads");
const WIDTHS = [400, 800, 1200, 1600, 2400];

export const LIMITS = { image: 25 * 1024 * 1024, video: 60 * 1024 * 1024, model: 40 * 1024 * 1024 };

const TYPES: Record<string, { kind: "image" | "video" | "model"; mime: string }> = {
  jpg: { kind: "image", mime: "image/jpeg" },
  jpeg: { kind: "image", mime: "image/jpeg" },
  png: { kind: "image", mime: "image/png" },
  webp: { kind: "image", mime: "image/webp" },
  mp4: { kind: "video", mime: "video/mp4" },
  webm: { kind: "video", mime: "video/webm" },
  glb: { kind: "model", mime: "model/gltf-binary" },
  usdz: { kind: "model", mime: "model/vnd.usdz+zip" },
};

export type MediaRow = typeof schema.media.$inferSelect;

export function mediaUrl(p: string) {
  return `/media/${p.split("/").map(encodeURIComponent).join("/")}`;
}

/** بهترین نشانی عکس برای عرض موردنیاز. */
export function imageUrl(m: Pick<MediaRow, "path" | "variants"> | null | undefined, width = 800) {
  if (!m) return "";
  const keys = Object.keys(m.variants || {}).map(Number).sort((a, b) => a - b);
  const pick = keys.find((k) => k >= width) ?? keys[keys.length - 1];
  return mediaUrl(pick ? m.variants[String(pick)] : m.path);
}

export function srcSet(m: Pick<MediaRow, "path" | "variants"> | null | undefined) {
  if (!m) return "";
  return Object.entries(m.variants || {})
    .map(([w, p]) => `${mediaUrl(p)} ${w}w`)
    .join(", ");
}

export async function getMediaMap(ids: (number | null | undefined)[]) {
  const list = [...new Set(ids.filter((x): x is number => !!x))];
  if (!list.length) return new Map<number, MediaRow>();
  const db = await getDb();
  const rows = await db.select().from(schema.media).where(inArray(schema.media.id, list));
  return new Map(rows.map((r) => [r.id, r]));
}

/** ذخیرهٔ یک فایل بارگذاری‌شده. نوع از پسوند و محتوای فایل بررسی می‌شود. */
export async function saveUpload(file: File, alt = ""): Promise<MediaRow> {
  const ext = (file.name.split(".").pop() || "").toLowerCase();
  const type = TYPES[ext];
  if (!type) throw new Error("نوع فایل پشتیبانی نمی‌شود (JPG، PNG، WebP، MP4، WebM، GLB، USDZ)");
  if (file.size > LIMITS[type.kind]) throw new Error(`حجم فایل بیش از حد مجاز است (${Math.round(LIMITS[type.kind] / 1048576)} مگابایت)`);

  const buf = Buffer.from(await file.arrayBuffer());
  const now = new Date();
  const dir = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, "0")}`;
  const base = `${crypto.randomBytes(6).toString("hex")}-${file.name
    .replace(/\.[^.]+$/, "")
    .replace(/[^a-zA-Z0-9-_]+/g, "-")
    .slice(0, 40) || "file"}`;
  await fs.mkdir(path.join(/*turbopackIgnore: true*/ UPLOAD_DIR, dir), { recursive: true });

  const variants: Record<string, string> = {};
  let width: number | null = null;
  let height: number | null = null;
  let rel = `${dir}/${base}.${ext}`;

  if (type.kind === "image") {
    const sharp = (await import("sharp")).default;
    const img = sharp(buf, { failOn: "error" }).rotate();
    const meta = await img.metadata();
    if (!meta.width || !meta.height) throw new Error("فایل عکس معتبر نیست");
    width = meta.width;
    height = meta.height;
    // نسخهٔ اصلی به‌صورت WebP باکیفیت (بدون متادیتای GPS و دوربین)
    rel = `${dir}/${base}.webp`;
    await img.clone().webp({ quality: 88 }).toFile(path.join(/*turbopackIgnore: true*/ UPLOAD_DIR, rel));
    for (const w of WIDTHS) {
      if (w > meta.width && w !== WIDTHS[0]) continue;
      const vr = `${dir}/${base}-${w}.webp`;
      await img.clone().resize({ width: Math.min(w, meta.width) }).webp({ quality: 80 }).toFile(path.join(/*turbopackIgnore: true*/ UPLOAD_DIR, vr));
      variants[String(w)] = vr;
    }
  } else {
    const head = buf.subarray(0, 12).toString("latin1");
    const okVideo = type.kind !== "video" || head.includes("ftyp") || buf.subarray(0, 4).toString("hex") === "1a45dfa3";
    const okModel = type.kind !== "model" || (ext === "glb" ? head.startsWith("glTF") : buf.subarray(0, 2).toString("latin1") === "PK");
    if (!okVideo || !okModel) throw new Error("محتوای فایل با پسوندش نمی‌خواند");
    await fs.writeFile(path.join(/*turbopackIgnore: true*/ UPLOAD_DIR, rel), buf);
  }

  const db = await getDb();
  const [row] = await db
    .insert(schema.media)
    .values({ kind: type.kind, path: rel, variants, originalName: file.name.slice(0, 120), mime: type.kind === "image" ? "image/webp" : type.mime, size: buf.length, width, height, alt })
    .returning();
  return row;
}

export async function deleteMediaFiles(m: MediaRow) {
  for (const p of [m.path, ...Object.values(m.variants || {})]) {
    await fs.rm(path.join(/*turbopackIgnore: true*/ UPLOAD_DIR, p), { force: true });
  }
}
