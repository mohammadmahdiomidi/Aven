import { toman } from "@/lib/format";
import type { Tier } from "@/lib/settings";

export function TierCard({ t }: { t: { cur: Tier; next?: Tier; spent: number } }) {
  const pct = t.next ? Math.min(100, Math.round(((t.spent - t.cur.min) / Math.max(1, t.next.min - t.cur.min)) * 100)) : 100;
  return (
    <div className="tier">
      <span className="en">{t.cur.nameEn}</span>
      <h3>عضو {t.cur.name}</h3>
      <div className="bar"><i style={{ width: `${pct}%` }} /></div>
      <span className="small">
        {t.next ? `خرید ۱۲ ماه اخیر: ${toman(t.spent)}؛ ${toman(t.next.min - t.spent)} تا سطح ${t.next.name}` : "بالاترین سطح باشگاه Aven"}
      </span>
    </div>
  );
}
