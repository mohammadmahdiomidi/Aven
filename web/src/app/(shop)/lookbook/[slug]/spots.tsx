"use client";
import { useState } from "react";

type S = { x: number; y: number; name: string; price: number; slug: string; image: string };

export function LookImage({ src, srcSet, alt, spots }: { src: string; srcSet: string; alt: string; spots: S[] }) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <figure className="look-fig">
      <img src={src} srcSet={srcSet} sizes="(max-width: 900px) 100vw, 900px" alt={alt} loading="lazy" />
      {spots.map((s, i) => (
        <div key={i} className={`hot${open === i ? " on" : ""}`} style={{ left: `${s.x}%`, top: `${s.y}%` }}>
          <button type="button" aria-label={s.name} aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)}><span /></button>
          {open === i && (
            <a className="hot-card" href={`/p/${s.slug}`} style={s.x > 60 ? { right: 0 } : { left: 0 }}>
              {s.image && <img src={s.image} alt="" />}
              <span><b>{s.name}</b><small>{s.price.toLocaleString("fa-IR")} تومان</small><small className="go">دیدن و خرید ←</small></span>
            </a>
          )}
        </div>
      ))}
    </figure>
  );
}
