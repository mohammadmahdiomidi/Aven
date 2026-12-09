"use client";
/**
 * «رگال» محصولات: لباس‌ها روی چوب‌لباسی از یک میلهٔ طلایی آویزان‌اند و با نشانگر تاب می‌خورند.
 * با انتخاب هر کدام، بقیه محو می‌شوند و جزئیات (رنگ، سایزهای موجود، قیمت) زیرش باز می‌شود.
 */
import { useState } from "react";
import type { CardProduct } from "@/lib/catalog";
import { CatIcon } from "../Icons";

const toman = (n: number) => `${n.toLocaleString("fa-IR")} تومان`;

function Hanger() {
  return (
    <svg className="rail-hook" viewBox="0 0 54 58" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M27 2c5 0 7 3 7 6s-3 5-7 7v6" />
      <path d="M27 21L4 42q-2 3 2 3h42q4 0 2-3Z" />
    </svg>
  );
}

export function Rail({ items }: { items: CardProduct[] }) {
  const [on, setOn] = useState(-1);
  const cur = on >= 0 ? items[on] : null;
  return (
    <div className={`rail${cur ? " focus" : ""}`}>
      <div className="rail-bar" aria-hidden="true" />
      <ul className="rail-list">
        {items.map((p, i) => (
          <li key={p.id} className={`rail-item${on === i ? " on" : ""}`} style={{ animationDelay: `${i * 90}ms` }}>
            <button type="button" className="rail-hang" style={{ animationDelay: `${i * 110}ms`, background: "none", border: 0, padding: 0, cursor: "pointer", font: "inherit", color: "inherit" }} onClick={() => setOn(on === i ? -1 : i)} aria-expanded={on === i} aria-label={`${p.name}، ${toman(p.price)}`}>
              <Hanger />
              <span className="rail-ph">
                {p.image ? <img src={p.image} srcSet={p.imageSet || undefined} sizes="260px" alt="" loading="lazy" /> : <span className="ph-empty"><CatIcon name="party" /></span>}
              </span>
              <span className="rail-meta">
                <small>{String(i + 1).padStart(2, "0")}</small>
                <b>{p.name}</b>
                <span>{p.category}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {cur && (
        <div className="rail-panel" key={cur.id} aria-live="polite">
          <span className="price">
            {cur.compareAtPrice && cur.compareAtPrice > cur.price && <del>{toman(cur.compareAtPrice)}</del>} {toman(cur.price)}
          </span>
          {cur.colors.length > 0 && (
            <span className="pc-colors" aria-label={`رنگ‌ها: ${cur.colors.map((c) => c.name).join("، ")}`}>
              {cur.colors.map((c) => <i key={c.name} title={c.name} style={{ background: c.hex }} />)}
            </span>
          )}
          {cur.sizes.length > 0 && <span className="sz" aria-label="سایزهای موجود">{cur.sizes.map((s) => <b key={s}>{s}</b>)}</span>}
          <div className="btns">
            <a className="btn" href={`/p/${cur.slug}`}>دیدن و خرید</a>
            <button className="btn lt" type="button" onClick={() => setOn(-1)}>بستن</button>
          </div>
        </div>
      )}
    </div>
  );
}
