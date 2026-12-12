/** کش حافظه‌ای کوتاه‌مدت (۱۵ ثانیه) برای نوار شمارش معکوس تخفیف خودکار. */
import "server-only";
import { and, eq, gt, isNotNull } from "drizzle-orm";
import { getDb, schema } from "./db";

export type ActiveCountdown = { name: string; endsAt: string } | null;

const g = globalThis as unknown as { __avenCountdown?: { at: number; value: ActiveCountdown } };
const TTL = 15_000;

export async function getActiveCountdown(): Promise<ActiveCountdown> {
  const hit = g.__avenCountdown;
  if (hit && Date.now() - hit.at < TTL) return hit.value;
  const db = await getDb();
  const now = new Date();
  const rows = await db.query.promotions.findMany({
    where: and(eq(schema.promotions.isActive, true), eq(schema.promotions.countdown, true), isNotNull(schema.promotions.endsAt), gt(schema.promotions.endsAt, now)),
  });
  const cd = rows.find((p) => !p.startsAt || p.startsAt.getTime() <= now.getTime());
  const value: ActiveCountdown = cd ? { name: cd.name, endsAt: cd.endsAt!.toISOString() } : null;
  g.__avenCountdown = { at: Date.now(), value };
  return value;
}

export function clearCountdownCache() {
  g.__avenCountdown = undefined;
}
