"use client";
/**
 * صفحهٔ محصول (بخش تعاملی): عکس‌ها | ۳۶۰° | سه‌بعدی | فیلم، انتخاب سایز و رنگ، افزودن به سبد،
 * «موجود شد، خبرم کن»، نوار خرید ثابت در موبایل.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { WishButton, beacon, flyToBag } from "./Client";
import { Hero3DView } from "./Hero3D";
import { useStore } from "./Store";

const fa = (n: number) => n.toLocaleString("fa-IR");
const toman = (n: number) => `${fa(n)} تومان`;

export type PV = {
  id: number;
  slug: string;
  name: string;
  price: number;
  compareAtPrice: number | null;
  categoryName: string;
  categorySlug: string;
  isNewBadge: boolean;
  shortDescription: string;
  description: string;
  care: string;
  gallery: { id: number; src: string; srcSet: string; thumb: string; alt: string }[];
  spinFrames: string[];
  video: string;
  model: string;
  modelIos: string;
  sizes: string[];
  colors: { id: number; name: string; hex: string }[];
  variants: { id: number; size: string; colorId: number | null; stock: number; price: number }[];
  hasSizes: boolean;
  modelInfo: string;
  fabric: string;
  fit: string;
  edition: number | null;
  look3d: string;
  measurements: import("@/lib/db/schema").Measure[];
};

type Tab = "photos" | "spin" | "model" | "video" | "look";

export const MEASURE_COLS: [keyof Omit<import("@/lib/db/schema").Measure, "size">, string][] = [
  ["length", "قد لباس"],
  ["shoulder", "سرشانه"],
  ["bust", "دور سینه"],
  ["waist", "دور کمر"],
  ["hip", "دور باسن"],
  ["sleeve", "قد آستین"],
];

export function ProductView({
  p,
  sizeTable,
  sizeNote,
  shippingText,
  freeExchange = "",
  consultHref = "",
  recSize,
  lowStock,
  restock,
  sizesLink,
  quickSize = "",
}: {
  p: PV;
  sizeTable: { size: string; b: [number, number]; w: [number, number]; hp: [number, number] }[];
  sizeNote: string;
  shippingText: string;
  freeExchange?: string;
  consultHref?: string;
  recSize: string;
  lowStock: number;
  restock: boolean;
  sizesLink: boolean;
  quickSize?: string;
}) {
  const { add, toast } = useStore();
  const [tab, setTab] = useState<Tab>("photos");
  const [img, setImg] = useState(0);
  const [size, setSize] = useState<string>(p.sizes.length === 1 ? p.sizes[0] : "");
  const [color, setColor] = useState<number | null>(p.colors.length === 1 ? p.colors[0].id : null);
  const [barOn, setBarOn] = useState(false);
  const formRef = useRef<HTMLDivElement>(null);

  const tabs: [Tab, string][] = [["photos", "عکس‌ها"]];
  if (p.spinFrames.length >= 2) tabs.push(["spin", "۳۶۰°"]);
  if (p.model) tabs.push(["model", "سه‌بعدی"]);
  else if (p.look3d) tabs.push(["look", "سه‌بعدی"]);
  if (p.video) tabs.push(["video", "فیلم"]);

  const needSize = p.hasSizes && p.sizes.length > 0;
  const needColor = p.colors.length > 0;
  const match = (s: string, c: number | null) => p.variants.find((v) => (!needSize || v.size === s) && (!needColor || v.colorId === c));
  const available = (s: string, c: number | null) =>
    p.variants.some((v) => v.stock > 0 && (!needSize || !s || v.size === s) && (!needColor || c === null || v.colorId === c));
  const selected = (!needSize || size) && (!needColor || color !== null) ? match(size, color) : p.variants.length === 1 ? p.variants[0] : undefined;
  const price = selected?.price ?? p.price;
  const oos = useMemo(() => p.variants.filter((v) => v.stock <= 0), [p.variants]);

  const stockText = !selected
    ? needSize && !size
      ? "سایز خود را انتخاب کنید"
      : needColor && color === null
        ? "رنگ را انتخاب کنید"
        : "این ترکیب موجود نیست"
    : selected.stock <= 0
      ? "ناموجود"
      : selected.stock <= lowStock
        ? `فقط ${fa(selected.stock)} عدد باقی مانده`
        : "موجود، ارسال از فردا";

  function addToCart() {
    if (!selected || selected.stock <= 0) {
      formRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      toast(needSize && !size ? (recSize ? `سایز را انتخاب کنید؛ پیشنهاد ما برای شما ${recSize} است` : "لطفاً سایز را انتخاب کنید") : stockText);
      return;
    }
    add({
      variantId: selected.id,
      qty: 1,
      name: p.name,
      slug: p.slug,
      image: p.gallery[0]?.thumb ?? "",
      price,
      size: selected.size,
      color: p.colors.find((c) => c.id === selected.colorId)?.name ?? "",
    });
    beacon("cart", p.id);
    flyToBag(document.querySelector<HTMLElement>(".pd .stage img, .pd .stage") ?? null, p.gallery[0]?.thumb ?? "");
  }

  useEffect(() => {
    const el = formRef.current;
    if (!el || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver(([e]) => setBarOn(!e.isIntersecting && e.boundingClientRect.top < 0));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (tab === "model" && !customElements.get("model-viewer") && !document.getElementById("mv-js")) {
      const s = document.createElement("script");
      s.id = "mv-js";
      s.src = "/vendor/model-viewer-4.4.0.min.js";
      document.head.appendChild(s);
    }
  }, [tab]);

  const cur = p.gallery[img];

  return (
    <div className="pd">
      <div className="media-col">
        {tabs.length > 1 && (
          <div className="media-tabs" role="tablist" aria-label="نمایش محصول">
            {tabs.map(([k, l]) => (
              <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>
                {l}
              </button>
            ))}
          </div>
        )}
        {tab === "photos" && (
          <div className="gal">
            {p.gallery.length > 1 && (
              <div className="thumbs">
                {p.gallery.map((g, i) => (
                  <button key={g.id} type="button" aria-pressed={i === img} aria-label={`عکس ${fa(i + 1)}`} onClick={() => setImg(i)}>
                    <img src={g.thumb} alt="" loading="lazy" />
                  </button>
                ))}
              </div>
            )}
            <div className="stage tilt">
              {cur ? (
                <a href={cur.src} target="_blank" rel="noopener" className="zoom" aria-label="نمایش بزرگ عکس">
                  <img src={cur.src} srcSet={cur.srcSet || undefined} sizes="(max-width:820px) 100vw, 55vw" alt={cur.alt} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
                </a>
              ) : null}
            </div>
          </div>
        )}
        {tab === "spin" && <Spin frames={p.spinFrames} name={p.name} />}
        {tab === "model" && (
          <div className="stage">
            <model-viewer
              src={p.model}
              ios-src={p.modelIos || undefined}
              poster={p.gallery[0]?.src}
              alt={p.name}
              camera-controls=""
              touch-action="pan-y"
              auto-rotate=""
              auto-rotate-delay="1500"
              rotation-per-second="18deg"
              shadow-intensity="0.8"
              environment-image="neutral"
              ar=""
              ar-modes="webxr scene-viewer quick-look"
            >
              <button slot="ar-button" className="ar-btn">مشاهده در اتاق شما</button>
            </model-viewer>
          </div>
        )}
        {tab === "look" && (
          <div className="stage look3d">
            <Hero3DView
              kind="garment"
              garment={{
                style: (p.look3d.split(":")[0] || "vest") as "vest" | "peplum" | "jacket",
                kind: (p.look3d.split(":")[1] || "tweed") as "tweed" | "crepe" | "sequin",
                hex: (p.colors.find((c) => c.id === color) ?? p.colors[0])?.hex ?? "#CFC2AA",
              }}
            />
            <span className="look3d-hint">با حرکت انگشت یا نشانگر بچرخانید · رنگ را از کنار انتخاب کنید</span>
          </div>
        )}
        {tab === "video" && (
          <div className="stage">
            <video src={p.video} poster={p.gallery[0]?.src} autoPlay muted loop playsInline controls controlsList="nodownload" aria-label={`فیلم ${p.name}`} />
          </div>
        )}
      </div>

      <div className="info">
        <span className="cat-l">
          {p.categoryName}
          {p.isNewBadge ? " · جدید" : ""}
        </span>
        <h1>{p.name}</h1>
        <div className="price">
          {p.compareAtPrice && p.compareAtPrice > price && <del>{toman(p.compareAtPrice)}</del>}
          {toman(price)}
        </div>
        {(p.fabric || p.fit || p.modelInfo) && (
          <ul className="pv-sum">
            {p.fabric && <li><span>جنس</span>{p.fabric}</li>}
            {p.modelInfo && <li><span>مدل</span>{p.modelInfo.replace(/^مدل[:：]\s*/, "")}</li>}
            {p.fit && <li><span>فرم</span>{p.fit}</li>}
          </ul>
        )}
        {p.edition ? <p className="pv-ed">تولید محدود: {fa(p.edition)} عدد</p> : null}
        {p.shortDescription && <p className="lead">{p.shortDescription}</p>}

        <div ref={formRef}>
          {needColor && (
            <>
              <div className="lbl">
                <span>رنگ{color !== null ? `: ${p.colors.find((c) => c.id === color)?.name}` : ""}</span>
              </div>
              <div className="sw" role="group" aria-label="رنگ">
                {p.colors.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    title={c.name}
                    aria-label={c.name}
                    aria-pressed={color === c.id}
                    disabled={!available(size, c.id)}
                    style={{ background: c.hex }}
                    onClick={() => setColor(color === c.id ? null : c.id)}
                  />
                ))}
              </div>
            </>
          )}
          {needSize && (
            <>
              <div className="lbl">
                <span>سایز{size ? `: ${size}` : ""}</span>
                <a className="link" href="#size-guide" onClick={() => ((document.getElementById("size-guide") as HTMLDetailsElement).open = true)}>
                  راهنمای سایز
                </a>
              </div>
              <div className="sizes" role="group" aria-label="سایز">
                {p.sizes.map((s) => (
                  <button key={s} type="button" aria-pressed={size === s} disabled={!available(s, color)} className={recSize === s ? "rec" : ""} onClick={() => setSize(size === s ? "" : s)}>
                    {s}
                  </button>
                ))}
              </div>
              <p className="size-hint">
                {recSize ? (
                  <>سایز پیشنهادی برای شما: <b>{recSize}</b></>
                ) : quickSize ? null : sizesLink ? (
                  <a href="/account/sizes">اندازه‌هایتان را ثبت کنید تا سایز مناسب را پیشنهاد کنیم</a>
                ) : null}
              </p>
              {!recSize && quickSize && <SizeFinder table={quickSize} sizes={p.sizes} available={(s) => available(s, color)} onPick={setSize} />}
            </>
          )}
          <p className={`stock${selected && selected.stock <= 0 ? " out" : ""}`}>{stockText}</p>
          <div className="acts">
            <button className="btn" type="button" onClick={addToCart} disabled={!!selected && selected.stock <= 0}>
              افزودن به سبد خرید
            </button>
            <WishButton id={p.id} big />
          </div>
          {restock && oos.length > 0 && <Notify p={p} oos={oos} />}
        </div>

        {freeExchange && <p className="free-ex">{freeExchange}</p>}
        {consultHref && <p className="note" style={{ marginTop: 10 }}>سایز یا ست کردنش را مطمئن نیستید؟ <a href={consultHref}>مشاورهٔ تصویری رایگان</a></p>}
        <div className="acc-list">
          {needSize && (
            <details id="size-guide">
              <summary>راهنمای سایز</summary>
              <div className="body">
                <div className="scroll">
                  <table className="table">
                    <thead>
                      <tr><th>سایز</th><th className="num">دور سینه</th><th className="num">دور کمر</th><th className="num">دور باسن</th></tr>
                    </thead>
                    <tbody>
                      {sizeTable.map((r) => (
                        <tr key={r.size}>
                          <td>{r.size}</td>
                          <td className="num">{fa(r.b[0])}–{fa(r.b[1])}</td>
                          <td className="num">{fa(r.w[0])}–{fa(r.w[1])}</td>
                          <td className="num">{fa(r.hp[0])}–{fa(r.hp[1])}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="note">{sizeNote}</p>
                {p.measurements.length > 0 && (
                  <>
                    <b style={{ display: "block", marginTop: 14, color: "var(--ink)" }}>اندازهٔ خود این لباس (سانتی‌متر)</b>
                    <div className="scroll">
                      <table className="table">
                        <thead>
                          <tr>
                            <th>سایز</th>
                            {MEASURE_COLS.filter(([k]) => p.measurements.some((m) => m[k])).map(([k, l]) => <th key={k} className="num">{l}</th>)}
                          </tr>
                        </thead>
                        <tbody>
                          {p.measurements.map((m) => (
                            <tr key={m.size}>
                              <td>{m.size}</td>
                              {MEASURE_COLS.filter(([k]) => p.measurements.some((x) => x[k])).map(([k]) => <td key={k} className="num">{m[k] ? fa(m[k]!) : "—"}</td>)}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </div>
            </details>
          )}
          {p.care && (
            <details>
              <summary>جنس و نگهداری</summary>
              <div className="body">{p.care}</div>
            </details>
          )}
          {p.description && (
            <details>
              <summary>توضیحات</summary>
              <div className="body rich prose" dangerouslySetInnerHTML={{ __html: p.description }} />
            </details>
          )}
          <details>
            <summary>ارسال و بازگشت</summary>
            <div className="body">{shippingText}</div>
          </details>
        </div>
      </div>

      <div className={`buybar${barOn ? " on" : ""}`} aria-hidden="true">
        <div className="bb-info">
          <span className="bb-t">{p.name}</span>
          <span className="bb-p">{toman(price)}</span>
        </div>
        <button className="btn" type="button" tabIndex={-1} onClick={addToCart}>
          افزودن به سبد
        </button>
      </div>
    </div>
  );
}

function Spin({ frames, name }: { frames: string[]; name: string }) {
  const [i, setI] = useState(0);
  const [touched, setTouched] = useState(false);
  const drag = useRef<{ x: number; f: number } | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const n = frames.length;
  const show = (k: number) => setI(((k % n) + n) % n);

  useEffect(() => {
    let loaded = 0;
    frames.forEach((src) => {
      const im = new Image();
      im.onload = () => {
        loaded++;
        if (loaded === n && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
          let k = 0;
          const t = window.setInterval(() => {
            setI((x) => (x + 1) % n);
            if (++k >= n) window.clearInterval(t);
          }, 70);
          (ref.current as unknown as { t?: number } | null) && ((ref.current as unknown as { t?: number }).t = t);
        }
      };
      im.src = src;
    });
  }, [frames, n]);

  const stop = () => {
    setTouched(true);
    const t = (ref.current as unknown as { t?: number } | null)?.t;
    if (t) window.clearInterval(t);
  };

  return (
    <div className="stage">
      <div
        ref={ref}
        className="spin-stage"
        tabIndex={0}
        role="img"
        aria-label={`نمای ۳۶۰ درجهٔ ${name}؛ برای چرخاندن بکشید یا از کلیدهای جهت استفاده کنید`}
        onPointerDown={(e) => {
          stop();
          drag.current = { x: e.clientX, f: i };
          e.currentTarget.setPointerCapture(e.pointerId);
          e.currentTarget.classList.add("grab");
        }}
        onPointerMove={(e) => {
          if (!drag.current) return;
          const step = Math.max(5, e.currentTarget.clientWidth / (n * 1.3));
          show(drag.current.f - Math.round((e.clientX - drag.current.x) / step));
        }}
        onPointerUp={(e) => {
          drag.current = null;
          e.currentTarget.classList.remove("grab");
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") (stop(), show(i + 1));
          if (e.key === "ArrowRight") (stop(), show(i - 1));
        }}
      >
        <img src={frames[i]} alt="" draggable={false} />
      </div>
      <p className={`hint${touched ? " off" : ""}`}>برای چرخاندن بکشید</p>
    </div>
  );
}

function Notify({ p, oos }: { p: PV; oos: PV["variants"] }) {
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState("");
  const label = (v: PV["variants"][number]) => [v.size, p.colors.find((c) => c.id === v.colorId)?.name].filter(Boolean).join("، ") || "این محصول";
  return (
    <div className="notify">
      <button type="button" className="link" aria-expanded={open} onClick={() => setOpen(!open)}>
        سایز یا رنگ موردنظرتان ناموجود است؟ خبرتان می‌کنیم
      </button>
      {open && (
        <form
          className="notify-form"
          onSubmit={async (e) => {
            e.preventDefault();
            const f = e.currentTarget;
            const body = { variantId: Number((f.elements.namedItem("v") as HTMLSelectElement).value), mobile: (f.elements.namedItem("m") as HTMLInputElement).value };
            const r = await fetch("/api/restock", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
            const j = await r.json().catch(() => ({}));
            setMsg(j.message ?? "خطا؛ دوباره تلاش کنید");
          }}
        >
          <label className="f">
            سایز و رنگ
            <select className="field" name="v">
              {oos.map((v) => (
                <option key={v.id} value={v.id}>{label(v)}</option>
              ))}
            </select>
          </label>
          <label className="f">
            شمارهٔ موبایل
            <input className="field" name="m" inputMode="tel" autoComplete="tel" dir="ltr" placeholder="09121234567" required />
          </label>
          <button className="btn lt" type="submit">خبرم کنید</button>
          <p className="note" aria-live="polite" style={{ margin: 0 }}>{msg}</p>
        </form>
      )}
    </div>
  );
}

/* ---------- «سایز من چیه؟» با سه سؤال ---------- */
type Fit = "snug" | "regular" | "loose";
const FIT: [Fit, string][] = [["snug", "جذب"], ["regular", "معمولی"], ["loose", "آزاد"]];

/** سایز بر پایهٔ وزن (جدول پنل)، با یک پله جابه‌جایی برای قد بلند/کوتاه و ترجیح فرم. */
export function quickSizeFor(table: string, sizes: string[], h: number, w: number, fit: Fit) {
  const rows = table
    .split(/[,،]/)
    .map((x) => x.split(":").map((y) => y.trim()))
    .filter(([s, n]) => s && Number(n) > 0)
    .map(([s, n]) => ({ s: s.toUpperCase(), max: Number(n) }));
  if (!rows.length || !w) return "";
  let i = rows.findIndex((r) => w <= r.max);
  if (i < 0) i = rows.length - 1;
  if (h >= 176) i++;
  if (h && h <= 155) i--;
  if (fit === "loose") i++;
  if (fit === "snug") i--;
  i = Math.max(0, Math.min(rows.length - 1, i));
  // نزدیک‌ترین سایزی که این محصول دارد
  for (let d = 0; d < rows.length; d++) {
    for (const k of [i + d, i - d]) if (rows[k] && sizes.includes(rows[k].s)) return rows[k].s;
  }
  return "";
}

function SizeFinder({ table, sizes, available, onPick }: { table: string; sizes: string[]; available: (s: string) => boolean; onPick: (s: string) => void }) {
  const [open, setOpen] = useState(false);
  const [v, setV] = useState({ h: "", w: "", fit: "regular" as Fit });
  const [res, setRes] = useState("");
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("aven-size") || "null");
      if (saved?.w) {
        setV(saved);
        setRes(quickSizeFor(table, sizes, Number(saved.h), Number(saved.w), saved.fit));
      }
    } catch {
      /* */
    }
  }, [table, sizes]);
  const num = (x: string) => Number(x.replace(/[۰-۹]/g, (c) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(c))));
  function calc(e: React.FormEvent) {
    e.preventDefault();
    const r = quickSizeFor(table, sizes, num(v.h), num(v.w), v.fit);
    setRes(r);
    try {
      localStorage.setItem("aven-size", JSON.stringify({ h: String(num(v.h)), w: String(num(v.w)), fit: v.fit }));
    } catch {
      /* */
    }
    if (r && available(r)) onPick(r);
  }
  return (
    <div className="sf">
      {res && !open ? (
        <p className="size-hint">
          سایز پیشنهادی برای شما: <b>{res}</b>{" "}
          {available(res) ? <button type="button" className="sf-l" onClick={() => onPick(res)}>انتخاب</button> : <small>(این سایز الان موجود نیست)</small>}{" "}
          <button type="button" className="sf-l" onClick={() => setOpen(true)}>تغییر</button>
        </p>
      ) : !open ? (
        <button type="button" className="sf-l" onClick={() => setOpen(true)}>سایز من چیه؟ (سه سؤال کوتاه)</button>
      ) : (
        <form className="sf-box" onSubmit={calc}>
          <div className="sf-row">
            <label className="f">قد (سانتی‌متر)<input className="field" inputMode="numeric" value={v.h} onChange={(e) => setV({ ...v, h: e.target.value })} placeholder="۱۶۵" required /></label>
            <label className="f">وزن (کیلوگرم)<input className="field" inputMode="numeric" value={v.w} onChange={(e) => setV({ ...v, w: e.target.value })} placeholder="۵۸" required /></label>
          </div>
          <div className="sf-fit" role="radiogroup" aria-label="فرم دلخواه">
            <span>فرم دلخواه:</span>
            {FIT.map(([k, l]) => (
              <button key={k} type="button" role="radio" aria-checked={v.fit === k} onClick={() => setV({ ...v, fit: k })}>{l}</button>
            ))}
          </div>
          <button className="btn lt" type="submit">پیشنهاد سایز</button>
          {res && <p className="size-hint">سایز پیشنهادی: <b>{res}</b></p>}
        </form>
      )}
    </div>
  );
}
