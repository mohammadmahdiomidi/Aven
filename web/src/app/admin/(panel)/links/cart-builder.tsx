"use client";
/** ساخت لینک سبد خرید آماده برای ارسال در دایرکت اینستاگرام یا تلگرام. */
import { useState } from "react";

export type VariantOption = { id: number; name: string; size: string; color: string; stock: number };

export function CartLinkBuilder({ site, variants }: { site: string; variants: VariantOption[] }) {
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<{ v: VariantOption; qty: number }[]>([]);
  const [src, setSrc] = useState("instagram-dm");
  const [camp, setCamp] = useState("");
  const [copied, setCopied] = useState(false);

  const matches = q.trim()
    ? variants
        .filter((v) => `${v.name} ${v.size} ${v.color}`.toLowerCase().includes(q.trim().toLowerCase()) && !picked.some((p) => p.v.id === v.id))
        .slice(0, 10)
    : [];

  const clean = (s: string) => s.trim().replace(/\s+/g, "-").slice(0, 60);
  const itemsParam = picked.map((p) => `${p.v.id}:${p.qty}`).join(",");
  const qs = new URLSearchParams({
    ...(itemsParam ? { items: itemsParam } : {}),
    ...(src.trim() ? { src: clean(src) } : {}),
    ...(camp.trim() ? { c: clean(camp) } : {}),
  });
  const url = itemsParam ? `${site}/b?${qs}` : "";

  return (
    <div className="box" style={{ display: "grid", gap: 12 }}>
      <h2 style={{ margin: 0 }}>لینک سبد خرید آماده (دایرکت اینستاگرام / تلگرام)</h2>
      <p className="note" style={{ margin: 0 }}>کالاها و سایزهای پیشنهادی را انتخاب کنید؛ مشتری با باز کردن این لینک، سبدش خودکار پر می‌شود و مستقیم به صفحهٔ پرداخت می‌رود.</p>
      <input className="in" placeholder="جست‌وجوی محصول، سایز یا رنگ…" value={q} onChange={(e) => setQ(e.target.value)} />
      {matches.length > 0 && (
        <div className="row">
          {matches.map((v) => (
            <button
              key={v.id}
              type="button"
              className="btn lt sm"
              onClick={() => {
                setPicked((prev) => [...prev, { v, qty: 1 }]);
                setQ("");
              }}
            >
              + {[v.name, v.size, v.color].filter(Boolean).join(" · ")} ({v.stock.toLocaleString("fa-IR")})
            </button>
          ))}
        </div>
      )}
      {picked.length > 0 && (
        <div style={{ display: "grid", gap: 6 }}>
          {picked.map((p) => (
            <div key={p.v.id} className="row">
              <span style={{ flex: 1 }}>{[p.v.name, p.v.size, p.v.color].filter(Boolean).join(" · ")}</span>
              <input
                className="in ltr"
                style={{ width: 64 }}
                type="number"
                min={1}
                max={Math.min(10, Math.max(1, p.v.stock))}
                value={p.qty}
                onChange={(e) => setPicked((prev) => prev.map((x) => (x.v.id === p.v.id ? { ...x, qty: Math.max(1, Math.min(10, Number(e.target.value) || 1)) } : x)))}
              />
              <button type="button" className="btn bad sm" onClick={() => setPicked((prev) => prev.filter((x) => x.v.id !== p.v.id))}>×</button>
            </div>
          ))}
        </div>
      )}
      <div className="g2">
        <label className="f">منبع پیگیری<input className="in ltr" value={src} onChange={(e) => setSrc(e.target.value)} /></label>
        <label className="f">کمپین / نام استایلیست (اختیاری)<input className="in ltr" value={camp} onChange={(e) => setCamp(e.target.value)} /></label>
      </div>
      {url && (
        <div className="row">
          <input className="in ltr" readOnly value={url} style={{ flex: 1, minWidth: 260 }} onFocus={(e) => e.currentTarget.select()} />
          <button
            type="button"
            className="btn sm"
            onClick={async () => {
              await navigator.clipboard.writeText(url).catch(() => {});
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            }}
          >
            {copied ? "کپی شد ✓" : "کپی لینک سبد"}
          </button>
        </div>
      )}
    </div>
  );
}
