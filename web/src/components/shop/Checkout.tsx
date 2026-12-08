"use client";
/** فرم تسویه‌حساب: اطلاعات تماس، نشانی، ارسال، هدیه، کد تخفیف، خلاصهٔ سفارش (قیمت‌ها از سرور). */
import { useCallback, useEffect, useState } from "react";
import { useStore } from "./Store";
import { beacon } from "./Client";

const fa = (n: number) => n.toLocaleString("fa-IR");
const toman = (n: number) => `${fa(n)} تومان`;

type Pricing = {
  lines: { variantId: number; name: string; size: string; color: string; price: number; qty: number; image: string; lineTotal: number; problem: string; gift?: boolean }[];
  subtotal: number;
  discount: number;
  coupon: string;
  couponMessage: string;
  shipping: { id: number; name: string; description: string; cost: number; free: boolean }[];
  shippingId: number | null;
  shippingCost: number;
  total: number;
  vat: number;
  giftCard: string;
  giftCardAmount: number;
  giftCardMessage: string;
  promoDiscount: number;
  promoName: string;
  refDiscount: number;
  ok: boolean;
};

type Addr = { name: string; mobile: string; province: string; city: string; address: string; postcode: string };

/** تاریخ تحویل تقریبی: روزهای کاری (جمعه حساب نمی‌شود). */
function deliveryRange(min: number, max: number) {
  if (!max) return "";
  const add = (n: number) => {
    const d = new Date();
    let left = n;
    while (left > 0) {
      d.setDate(d.getDate() + 1);
      if (d.getDay() !== 5) left--;
    }
    return d;
  };
  const f = (d: Date) => new Intl.DateTimeFormat("fa-IR-u-ca-persian", { weekday: "long", day: "numeric", month: "long" }).format(d);
  return min >= max ? f(add(max)) : `${f(add(Math.max(1, min)))} تا ${f(add(max))}`;
}

const REMEMBER = "aven-co";

export function Checkout({ provinces, customer, addresses, giftEnabled, gatewayReady, gatewayNote = "", vatRate, deliveryMin = 0, deliveryMax = 0, badges = [] }: {
  provinces: string[];
  customer: { name: string; mobile: string; email: string } | null;
  addresses: Addr[];
  giftEnabled: boolean;
  gatewayReady: boolean;
  gatewayNote?: string;
  vatRate: number;
  deliveryMin?: number;
  deliveryMax?: number;
  badges?: string[];
}) {
  const { items, setQty, remove, clear } = useStore();
  const first = addresses[0];
  const [f, setF] = useState({
    name: first?.name ?? customer?.name ?? "",
    mobile: first?.mobile ?? customer?.mobile ?? "",
    email: customer?.email ?? "",
    province: first?.province ?? "تهران",
    city: first?.city ?? "",
    address: first?.address ?? "",
    postcode: first?.postcode ?? "",
    note: "",
    isGift: false,
    giftNote: "",
    saveAddress: !!customer && !first,
  });
  const [coupon, setCoupon] = useState("");
  const [applied, setApplied] = useState("");
  const [gift, setGift] = useState("");
  const [giftApplied, setGiftApplied] = useState("");
  const [showGift, setShowGift] = useState(false);
  const [shippingId, setShippingId] = useState<number | null>(null);
  const [pricing, setPricing] = useState<Pricing | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [showCoupon, setShowCoupon] = useState(false);
  const [showNote, setShowNote] = useState(false);
  const [remember, setRemember] = useState(true);
  const [eta, setEta] = useState("");

  // نام و نشانی خرید قبلی روی همین دستگاه (اگر از حساب نشانی نیامده)
  useEffect(() => {
    setEta(deliveryRange(deliveryMin, deliveryMax));
    if (first) return;
    try {
      const r = JSON.parse(localStorage.getItem(REMEMBER) || "null");
      if (r && typeof r === "object") {
        setF((cur) => ({
          ...cur,
          name: cur.name || r.name || "",
          mobile: cur.mobile || r.mobile || "",
          email: cur.email || r.email || "",
          province: r.province || cur.province,
          city: r.city || "",
          address: r.address || "",
          postcode: r.postcode || "",
        }));
      }
    } catch {
      /* */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const refresh = useCallback(async () => {
    const r = await fetch("/api/cart", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items: items.map((i) => ({ variantId: i.variantId, qty: i.qty })), coupon: applied, giftCard: giftApplied, province: f.province, shippingId, mobile: f.mobile }),
    });
    setPricing(await r.json());
  }, [items, applied, giftApplied, f.province, shippingId, f.mobile]);

  useEffect(() => {
    if (items.length) refresh();
  }, [refresh, items.length]);

  useEffect(() => {
    beacon("checkout");
  }, []);

  // ذخیرهٔ سبد برای یادآوری (فقط وقتی موبایل کامل وارد شده)
  useEffect(() => {
    const m = f.mobile.replace(/[^\d۰-۹]/g, "");
    if (m.length < 11 || !items.length) return;
    const t = window.setTimeout(() => {
      fetch("/api/cart/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mobile: f.mobile, name: f.name, items: items.map((i) => ({ variantId: i.variantId, qty: i.qty })) }),
      }).catch(() => {});
    }, 1500);
    return () => window.clearTimeout(t);
  }, [f.mobile, f.name, items]);

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setF({ ...f, [k]: e.target.type === "checkbox" ? (e.target as HTMLInputElement).checked : e.target.value });

  if (!items.length) {
    return (
      <div className="empty">
        <h2>سبد خرید خالی است</h2>
        <br />
        <a className="btn" href="/shop">دیدن کالکشن</a>
      </div>
    );
  }

  async function pay(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (remember) localStorage.setItem(REMEMBER, JSON.stringify({ name: f.name, mobile: f.mobile, email: f.email, province: f.province, city: f.city, address: f.address, postcode: f.postcode }));
      else localStorage.removeItem(REMEMBER);
    } catch {
      /* */
    }
    const r = await fetch("/api/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...f, items: items.map((i) => ({ variantId: i.variantId, qty: i.qty })), coupon: applied, giftCard: giftApplied, shippingId: pricing?.shippingId }),
    });
    const j = await r.json().catch(() => ({ ok: false, message: "خطای شبکه" }));
    if (j.ok) {
      // سبد تا پرداخت موفق می‌ماند (صفحهٔ سفارش پرداخت‌شده آن را خالی می‌کند)؛ سفارش رایگان همین‌جا تمام است
      if (!pricing || pricing.total <= 0) clear();
      else sessionStorage.setItem("aven-pending", "1");
      window.location.href = j.redirect;
      return;
    }
    setError(j.message);
    if (j.pricing) setPricing(j.pricing);
    setBusy(false);
  }

  return (
    <form className="co" onSubmit={pay} noValidate>
      <div>
        {!customer && (
          <p className="note" style={{ marginTop: 0 }}>
            حساب دارید؟ <a href="/account?next=/checkout">با موبایل وارد شوید</a> تا نشانی‌ها و سفارش‌هایتان ذخیره شود.
          </p>
        )}
        <div className="step">
          <h3>اطلاعات تماس</h3>
          <div className="fgrid">
            <label className="f">نام و نام خانوادگی<input className="field" value={f.name} onChange={set("name")} required autoComplete="name" /></label>
            <label className="f">موبایل<input className="field" value={f.mobile} onChange={set("mobile")} required inputMode="tel" autoComplete="tel" dir="ltr" placeholder="09121234567" style={{ textAlign: "right" }} /></label>
            <label className="f s2">ایمیل (اختیاری؛ رسید و فاکتور به آن فرستاده می‌شود)<input className="field" value={f.email} onChange={set("email")} type="email" autoComplete="email" dir="ltr" style={{ textAlign: "right" }} /></label>
          </div>
        </div>
        <div className="step">
          <h3>نشانی تحویل</h3>
          <div className="fgrid">
            <label className="f">استان
              <select className="field" value={f.province} onChange={set("province")}>{provinces.map((p) => <option key={p}>{p}</option>)}</select>
            </label>
            <label className="f">شهر<input className="field" value={f.city} onChange={set("city")} required /></label>
            <label className="f s2">نشانی کامل<textarea className="field" value={f.address} onChange={set("address")} required placeholder="خیابان، کوچه، پلاک، واحد" /></label>
            <label className="f">کد پستی<input className="field" value={f.postcode} onChange={set("postcode")} required inputMode="numeric" dir="ltr" style={{ textAlign: "right" }} /></label>
            {customer ? (
              <label className="f" style={{ flexDirection: "row", display: "flex", alignItems: "center", gap: 8, marginTop: 28 }}>
                <input type="checkbox" checked={f.saveAddress} onChange={set("saveAddress")} /> ذخیرهٔ این نشانی در حساب
              </label>
            ) : (
              <label className="f" style={{ flexDirection: "row", display: "flex", alignItems: "center", gap: 8, marginTop: 28 }}>
                <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} /> به خاطر سپردن روی این دستگاه
              </label>
            )}
          </div>
        </div>
        <div className="step">
          <h3>روش ارسال</h3>
          {pricing?.shipping.length ? (
            pricing.shipping.map((s) => (
              <label key={s.id} className="opt">
                <input type="radio" name="ship" checked={pricing.shippingId === s.id} onChange={() => setShippingId(s.id)} />
                <span>{s.name}{s.description && <small>{s.description}</small>}</span>
                <span className="price" style={{ flex: "none" }}>{s.free ? "رایگان" : toman(s.cost)}</span>
              </label>
            ))
          ) : (
            <p className="note">برای این استان روش ارسالی تعریف نشده است.</p>
          )}
        </div>
        {giftEnabled && (
          <div className="step">
            <label className="opt" style={{ marginBottom: 0 }}>
              <input type="checkbox" checked={f.isGift} onChange={set("isGift")} />
              <span>ارسال به‌عنوان هدیه<small>فاکتور قیمت‌دار داخل بسته گذاشته نمی‌شود</small></span>
            </label>
            {f.isGift && (
              <label className="f gift-note">متن کارت هدیه (اختیاری، تا ۲۰۰ حرف)
                <textarea className="field" maxLength={200} value={f.giftNote} onChange={set("giftNote")} placeholder="این متن با خط خوش روی کارت Aven نوشته می‌شود" />
              </label>
            )}
          </div>
        )}
        {showNote || f.note ? (
          <div className="step">
            <label className="f">یادداشت سفارش (اختیاری)<textarea className="field" value={f.note} onChange={set("note")} placeholder="مثلاً زمان مناسب تحویل" autoFocus /></label>
          </div>
        ) : (
          <button type="button" className="co-more" onClick={() => setShowNote(true)}>+ یادداشت یا زمان دلخواه تحویل</button>
        )}
      </div>

      <aside className="sum">
        <h3 style={{ fontSize: 19, fontWeight: 400 }}>خلاصهٔ سفارش</h3>
        {(pricing?.lines ?? []).map((l) => (
          <div className="li" key={`${l.variantId}${l.gift ? "g" : ""}`}>
            <div className="im">{l.image && <img src={l.image} alt="" />}</div>
            <div>
              <span>{l.name}</span>
              <small>{[l.size && `سایز ${l.size}`, l.color].filter(Boolean).join(" · ")}</small>
              {l.gift ? <small style={{ color: "var(--good)" }}>هدیهٔ Aven برای این سفارش</small> : <div className="qty">
                <button type="button" onClick={() => setQty(l.variantId, l.qty + 1)} aria-label="افزایش">+</button>
                <span style={{ minWidth: 22, textAlign: "center" }}>{fa(l.qty)}</span>
                <button type="button" onClick={() => setQty(l.variantId, l.qty - 1)} aria-label="کاهش">−</button>
              </div>}
              {l.problem && <small className="err">{l.problem}</small>}
            </div>
            <div style={{ textAlign: "end" }}>
              <div className="price">{l.gift ? "رایگان" : toman(l.lineTotal)}</div>
              {!l.gift && <button className="rm" type="button" onClick={() => remove(l.variantId)}>حذف</button>}
            </div>
          </div>
        ))}
        {showCoupon || applied ? (
          <div className="code">
            <input className="field ltr" placeholder="کد تخفیف" aria-label="کد تخفیف" value={coupon} onChange={(e) => setCoupon(e.target.value)} style={{ textAlign: "right" }} />
            <button className="btn lt" type="button" onClick={() => setApplied(coupon.trim())}>اعمال</button>
          </div>
        ) : (
          <button type="button" className="co-more" onClick={() => setShowCoupon(true)}>کد تخفیف دارید؟</button>
        )}
        {applied && pricing && <p className={pricing.coupon ? "ok" : "err"} style={{ margin: "4px 0 10px" }}>{pricing.couponMessage}</p>}
        {showGift || giftApplied ? (
          <div className="code">
            <input className="field ltr" placeholder="AVEN-XXXX-XXXX" aria-label="کد کارت هدیه" value={gift} onChange={(e) => setGift(e.target.value)} style={{ textAlign: "right" }} />
            <button className="btn lt" type="button" onClick={() => setGiftApplied(gift.trim())}>اعمال</button>
          </div>
        ) : (
          <button type="button" className="co-more" onClick={() => setShowGift(true)}>کارت هدیه دارید؟</button>
        )}
        {giftApplied && pricing && <p className={pricing.giftCard ? "ok" : "err"} style={{ margin: "4px 0 10px" }}>{pricing.giftCardMessage}</p>}
        {pricing && (
          <>
            <div className="row"><span>جمع کالاها</span><span className="price">{toman(pricing.subtotal)}</span></div>
            {pricing.promoDiscount > 0 && <div className="row dis"><span>{pricing.promoName}</span><span className="price">− {toman(pricing.promoDiscount)}</span></div>}
            {pricing.refDiscount > 0 && <div className="row dis"><span>هدیهٔ دعوت دوست</span><span className="price">− {toman(pricing.refDiscount)}</span></div>}
            {pricing.discount > 0 && <div className="row dis"><span>تخفیف ({pricing.coupon})</span><span className="price">− {toman(pricing.discount)}</span></div>}
            <div className="row"><span>ارسال</span><span className="price">{pricing.shippingCost ? toman(pricing.shippingCost) : "رایگان"}</span></div>
            {pricing.giftCardAmount > 0 && <div className="row dis"><span>کارت هدیه</span><span className="price">− {toman(pricing.giftCardAmount)}</span></div>}
            <div className="row tot"><span>مبلغ قابل پرداخت</span><span className="price">{toman(pricing.total)}</span></div>
            {vatRate > 0 && <p className="note" style={{ margin: "6px 0 16px" }}>شامل {toman(pricing.vat)} مالیات بر ارزش افزوده</p>}
          </>
        )}
        {eta && <p className="co-eta">تحویل تقریبی: <b>{eta}</b></p>}
        {error && <p className="err" role="alert">{error}</p>}
        <button className="btn full" type="submit" disabled={busy || !pricing?.ok || (!gatewayReady && (pricing?.total ?? 1) > 0)}>
          {busy ? "در حال ثبت…" : pricing ? (pricing.total > 0 ? `پرداخت ${toman(pricing.total)}` : "ثبت سفارش") : "پرداخت"}
        </button>
        {badges.length > 0 && (
          <ul className="co-badges">
            {badges.map((b) => <li key={b}>{b}</li>)}
          </ul>
        )}
        {!gatewayReady && <p className="note">پرداخت آنلاین به‌زودی فعال می‌شود.</p>}
        {gatewayReady && gatewayNote && <p className="note" style={{ textAlign: "center" }}>{gatewayNote}</p>}
        <p className="note" style={{ textAlign: "center" }}>با پرداخت، <a href="/pages/terms">شرایط خرید</a> را می‌پذیرید.</p>
      </aside>
      {pricing && (
        <div className="co-bar" aria-hidden={busy}>
          <div>
            <small>مبلغ قابل پرداخت</small>
            <b className="price">{toman(pricing.total)}</b>
          </div>
          <button className="btn" type="submit" tabIndex={-1} disabled={busy || !pricing.ok || (!gatewayReady && pricing.total > 0)}>
            {busy ? "…" : pricing.total > 0 ? "پرداخت" : "ثبت سفارش"}
          </button>
        </div>
      )}
    </form>
  );
}
