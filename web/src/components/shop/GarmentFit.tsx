"use client";
import { useState } from "react";
import { matchGarment, fitKeys, type FitKey, type Target } from "@/lib/fit";
import type { Measure } from "@/lib/db/schema";
import { toLatinDigits, fa } from "@/lib/format";
import { beacon } from "./Client";

const labels: Record<FitKey,string> = {
  bust:"دور سینه", waist:"دور کمر", hip:"دور باسن", length:"قد لباس", shoulder:"سرشانه", sleeve:"قد آستین",
};

export function GarmentFit({ rows, sizes, available, pick }: {
  rows: Measure[]; sizes: string[]; available: (s:string) => boolean; pick: (s:string) => void;
}) {
  const keys = fitKeys.filter(key => rows.some(m => sizes.includes(m.size) && (m[key] ?? 0) > 0));
  const [results, setResults] = useState<ReturnType<typeof matchGarment> | null>(null);
  if (!keys.some(k => ["bust","waist","hip"].includes(k))) return null;
  return <details className="fit-card" onToggle={e => { if (e.currentTarget.open) beacon("fit_open"); }}>
    <summary>مقایسه با لباس خودم <span dir="ltr">AVEN FIT</span></summary>
    <p className="note">لباسی با برش و کشسانی مشابه را صاف بگذارید. برای اندازه‌های دور لباس، پهنا را دو برابر کنید. حداقل یک دور را به سانتی‌متر وارد کنید. اندازه‌ها در این فرم ذخیره نمی‌شوند.</p>
    <form onChange={() => setResults(null)} onSubmit={e => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      const target: Target = {};
      for (const k of keys) {
        const value = toLatinDigits(String(f.get(k) || "").trim()).replace("٫",".");
        if (value) target[k] = Number(value);
      }
      setResults(matchGarment(rows,sizes,target));
      beacon("fit_compare");
    }}>
      <div className="fgrid">{keys.map(k => <label key={k} className="f">{labels[k]}
        <input className="field" name={k} inputMode="decimal" autoComplete="off"/>
      </label>)}</div>
      <button className="btn full lt" type="submit">مقایسهٔ اندازه‌ها</button>
    </form>
    <div aria-live="polite">
      {results && !results.length && <p className="note">عددها را بررسی کنید. برای این ترکیب دادهٔ کافی نداریم.</p>}
      {results?.slice(0,2).map(r => <div key={r.size} className="fit-result">
        <b>سایز {r.size}</b>
        <p>{r.differences.map(({ key,delta }) => labels[key] + (delta === 0 ? " یکسان" : " " + fa(Math.abs(delta)) + " سانتی‌متر " + (delta > 0 ? "بیشتر" : "کمتر"))).join("، ")}</p>
        <button type="button" className="link" disabled={!available(r.size)} onClick={() => pick(r.size)}>
          {available(r.size) ? `انتخاب سایز ${r.size}` : "در این انتخاب موجود نیست"}
        </button>
      </div>)}
    </div>
  </details>;
}
