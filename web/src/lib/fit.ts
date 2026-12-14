import type { Measure } from "./db/schema";

export const fitKeys = ["bust", "waist", "hip", "shoulder", "length", "sleeve"] as const;
export type FitKey = typeof fitKeys[number];
export type Target = Partial<Record<FitKey, number>>;

// مقایسهٔ دو لباس مشابه. اندازهٔ دور کامل با عرض لباس روی میز اشتباه نشود.
export function matchGarment(measures: Measure[], sizes: string[], target: Target) {
  const keys = fitKeys.filter(k => target[k] !== undefined);
  if (!keys.some(k => k === "bust" || k === "waist" || k === "hip") ||
      keys.some(k => !Number.isFinite(target[k]) || target[k]! <= 0)) return [];
  return measures.filter(m => sizes.includes(m.size) && keys.every(k => (m[k] ?? 0) > 0))
    .map(m => {
      const differences = keys.map(k => ({ key:k, delta: Math.round((m[k]! - target[k]!) * 10) / 10 }));
      const distance = differences.reduce((n, d) => n + Math.abs(d.delta), 0);
      return { size:m.size, differences, distance };
    })
    .sort((a,b) => a.distance - b.distance || sizes.indexOf(a.size) - sizes.indexOf(b.size));
}
