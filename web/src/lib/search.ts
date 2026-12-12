/**
 * جست‌وجوی محصول با فهم فارسی: «ي/ی»، «ك/ک»، نیم‌فاصله، ارقام فارسی، و غلط تایپی (اگر نتیجهٔ دقیق نبود،
 * نزدیک‌ترین نام‌ها با شباهت دوحرفی). جست‌وجوها در search_log ثبت می‌شوند (پنل › جست‌وجوها).
 */
import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { getDb, schema } from "./db";
import { toLatinDigits } from "./format";

export function normalizeFa(s: string) {
  return toLatinDigits(s || "")
    .toLowerCase()
    .replace(/ي/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/[ة]/g, "ه")
    .replace(/[أإآ]/g, "ا")
    .replace(/[ً-ٰٟ]/g, "") // اعراب
    .replace(/[‌‍‎‏]/g, " ") // نیم‌فاصله
    .replace(/[«»"'()،,.!?؟:;\-_/]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
}

const bigrams = (s: string) => {
  const t = ` ${s} `;
  const out = new Map<string, number>();
  for (let i = 0; i < t.length - 1; i++) out.set(t.slice(i, i + 2), (out.get(t.slice(i, i + 2)) ?? 0) + 1);
  return out;
};
function dice(a: string, b: string) {
  const A = bigrams(a);
  const B = bigrams(b);
  let inter = 0;
  let total = 0;
  A.forEach((n, k) => {
    inter += Math.min(n, B.get(k) ?? 0);
    total += n;
  });
  B.forEach((n) => (total += n));
  return total ? (2 * inter) / total : 0;
}

/** شناسهٔ محصولات فعالِ منطبق با عبارت؛ اول تطابق کلمه‌ای، وگرنه نزدیک‌ترین‌ها. */
export async function searchProductIds(q: string, limit = 200) {
  const n = normalizeFa(q);
  if (!n) return { ids: [] as number[], fuzzy: false };
  const cap = Math.max(1, Math.min(200, limit));
  const db = await getDb();
  const col = sql`translate(lower(${schema.products.name} || ' ' || ${schema.products.shortDescription} || ' ' || coalesce((select c.name from ${schema.categories} c where c.id = "products"."category_id"), '')), 'يكة' || chr(8204), 'یکه ')`;
  const tokens = n.split(" ").filter((t) => t.length > 0).slice(0, 6);
  const rows = await db
    .select({ id: schema.products.id })
    .from(schema.products)
    .where(and(eq(schema.products.status, "active"), ...tokens.map((t) => sql`${col} like ${`%${t}%`}`)))
    .limit(cap);
  if (rows.length) return { ids: rows.map((r) => r.id), fuzzy: false };
  // غلط تایپی: مقایسهٔ هر کلمه با کلمه‌های نام محصول
  const all = await db.select({ id: schema.products.id, name: schema.products.name }).from(schema.products).where(eq(schema.products.status, "active"));
  const scored = all
    .map((p) => {
      const words = normalizeFa(p.name).split(" ");
      const score = tokens.reduce((a, t) => a + Math.max(0, ...words.map((w) => dice(t, w))), 0) / tokens.length;
      return { id: p.id, score: Math.max(score, dice(n, normalizeFa(p.name))) };
    })
    .filter((x) => x.score >= 0.45)
    .sort((a, b) => b.score - a.score)
    .slice(0, Math.min(24, cap));
  return { ids: scored.map((x) => x.id), fuzzy: scored.length > 0 };
}

export async function logSearch(q: string, results: number) {
  const n = normalizeFa(q);
  if (!n || n.length < 2) return;
  try {
    const db = await getDb();
    await db
      .insert(schema.searchLog)
      .values({ q: n, count: 1, zero: results ? 0 : 1 })
      .onConflictDoUpdate({ target: schema.searchLog.q, set: { count: sql`${schema.searchLog.count} + 1`, zero: sql`${schema.searchLog.zero} + ${results ? 0 : 1}`, lastAt: new Date() } });
  } catch {}
}
