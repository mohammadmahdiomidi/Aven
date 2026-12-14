"use client";
import { useEffect, useRef, useState } from "react";
import { Icon } from "../Icons";
import { beacon } from "./Client";

type Link = { label: string; href: string };
export function ShopMenu({ links }: {links: Link[]}) {
  const panel = useRef<HTMLDialogElement>(null);
  return (
    <div className="shop-menu">
      <button type="button" className="ib" aria-haspopup="dialog" aria-label="باز کردن منو" onClick={() => panel.current?.showModal()}>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><path d="M2 8h20M2 15h15"/></svg>
      </button>
      <dialog ref={panel} className="side-menu" aria-label="منوی فروشگاه" onClick={e => { if (e.target === e.currentTarget) panel.current?.close(); }}>
        <nav>
          <button type="button" className="ib" aria-label="بستن منو" onClick={() => panel.current?.close()}><Icon name="close"/></button>
          <a href="/">خانه</a>
          {links.map(l => <a key={l.href + l.label} href={l.href}>{l.label}</a>)}
          <div>
            <a href="/account">حساب من</a><a href="/account/orders">پیگیری سفارش</a>
            {!links.some(l=>l.href==="/stylist") && <a href="/stylist">انتخاب استایل</a>}
            <a href="/consult">مشاورهٔ استایل</a><a href="/pages/contact">ارتباط با آون</a>
          </div>
        </nav>
      </dialog>
    </div>
  );
}

export function CampaignFilm({ src, poster }: {src: string; poster?: string}) {
  const ref = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    const video = ref.current;
    if (!video || matchMedia("(prefers-reduced-motion: reduce)").matches ||
        (navigator as Navigator & {connection?: {saveData?: boolean}}).connection?.saveData) return;
    void video.play().catch(() => {});
    const observer = new IntersectionObserver(([entry]) => { if (!entry.isIntersecting) video.pause(); });
    observer.observe(video);
    return () => observer.disconnect();
  }, []);
  return <>
    <video src={src} poster={poster} ref={ref} muted playsInline loop preload={poster ? "none" : "metadata"} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} />
    <button className="film-toggle" onClick={() => playing ? ref.current?.pause() : void ref.current?.play()}>{playing ? "توقف فیلم" : "پخش فیلم"}</button>
  </>;
}

export function StyleFinder({ occasions, sizes, budgets, choices }: {choices: {occasions:string[];size:string;budget:string}[]; occasions: string[]; sizes: string[]; budgets: {label:string; value:string}[]}) {
  const [occasion, setOccasion] = useState("");
  const [size, setSize] = useState("");
  const [price, setPrice] = useState("");
  const possible = (o:string, s:string, b:string) => choices.some(c =>
    (!o || c.occasions.includes(o)) && (!s || c.size === s) && (!b || c.budget === b));
  const options = (label: string, values: string[], selected: string, allowed: (v:string)=>boolean, change: (v:string) => void) => (
    <fieldset><legend>{label}</legend>
      {values.map(v => <button type="button" disabled={!allowed(v)} className="chip" key={v} aria-pressed={selected === v} onClick={() => change(selected === v ? "" : v)}>{v}</button>)}
    </fieldset>
  );
  return <form className="styling-form" action="/shop" onSubmit={() => beacon("stylist")}>
    <input type="hidden" name="available" value="1"/>
    {occasions.length > 0 && options("برای چه مناسبتی؟", occasions, occasion, o=>possible(o,size,price), setOccasion)}
    {sizes.length > 0 && options("چه سایزی می‌پوشید؟", sizes, size, s=>possible(occasion,s,price), setSize)}
    {budgets.length > 0 && <label className="f">بازهٔ قیمت (تومان)
      <select className="field" value={price} onChange={e=>setPrice(e.target.value)}>
        <option value="">همهٔ قیمت‌ها</option>
        {budgets.map(b => <option key={b.value} value={b.value} disabled={!possible(occasion,size,b.value)}>{b.label}</option>)}
      </select>
    </label>}
    {occasion && <input type="hidden" name="occ" value={occasion} />}
    {size && <input type="hidden" name="size" value={size} />}
    {price && <input type="hidden" name="price" value={price} />}
    <button className="btn full">نمایش لباس‌های مناسب</button>
    <a className="link" href="/consult">مشاوره با استایلیست</a>
  </form>;
}
