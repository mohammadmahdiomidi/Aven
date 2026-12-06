"use client";
/** اجزای کوچک تعاملی فروشگاه: دکمهٔ سبد، جست‌وجو، قلب، سبد کشویی، خبرنامه، حرکت هنگام اسکرول. */
import { useEffect, useRef, useState } from "react";
import { Icon } from "../Icons";
import { useStore } from "./Store";

const fa = (n: number) => n.toLocaleString("fa-IR");
const toman = (n: number) => `${fa(n)} تومان`;

export function CartButton() {
  const { count, setDrawer } = useStore();
  return (
    <button className="ib" type="button" onClick={() => setDrawer(true)} aria-label="سبد خرید">
      <Icon name="bag" />
      {count > 0 && <b>{fa(count)}</b>}
    </button>
  );
}

export function SearchToggle() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (open) ref.current?.focus();
  }, [open]);
  return (
    <>
      <button className="ib" type="button" aria-expanded={open} aria-label="جست‌وجو" onClick={() => setOpen(!open)}>
        <Icon name="search" />
      </button>
      {open && (
        <div className="search-bar" style={{ position: "absolute", insetInline: 0, top: "100%", background: "var(--iv)" }}>
          <form className="w" action="/shop" role="search">
            <label className="sr" htmlFor="q">جست‌وجو در محصولات</label>
            <input ref={ref} id="q" className="field" name="q" placeholder="جست‌وجو در محصولات" />
            <button className="btn" type="submit">جست‌وجو</button>
          </form>
        </div>
      )}
    </>
  );
}

export function WishButton({ id, big = false }: { id: number; big?: boolean }) {
  const { wish, toggleWish } = useStore();
  const on = wish.includes(id);
  return (
    <button type="button" className={big ? "wish2" : "wish"} aria-pressed={on} aria-label="افزودن به علاقه‌مندی‌ها" onClick={() => toggleWish(id)}>
      <Icon name="heart" />
    </button>
  );
}

export function CartDrawer() {
  const { items, drawer, setDrawer, setQty, remove, freeShippingOver } = useStore();
  const sub = items.reduce((a, i) => a + i.price * i.qty, 0);
  const left = freeShippingOver - sub;
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && setDrawer(false);
    document.addEventListener("keydown", k);
    return () => document.removeEventListener("keydown", k);
  }, [setDrawer]);
  return (
    <>
      {drawer && <div className="veil" onClick={() => setDrawer(false)} />}
      <aside className={`drawer${drawer ? " on" : ""}`} aria-label="سبد خرید" aria-hidden={!drawer}>
        <div className="dh">
          <h3>سبد خرید</h3>
          <button className="ib" type="button" onClick={() => setDrawer(false)} aria-label="بستن">
            <Icon name="close" />
          </button>
        </div>
        <div className="db">
          {items.length > 0 && freeShippingOver > 0 && (
            <div className="free-ship">
              <span>{left > 0 ? `${toman(left)} دیگر تا ارسال رایگان` : "ارسال این سفارش رایگان است"}</span>
              <i style={{ ["--p" as string]: `${Math.min(100, (sub / freeShippingOver) * 100)}%` }} />
            </div>
          )}
          {items.length ? (
            items.map((i) => (
              <div className="li" key={i.variantId}>
                <a className="im" href={`/p/${i.slug}`}>{i.image && <img src={i.image} alt="" />}</a>
                <div>
                  <span>{i.name}</span>
                  <small>{[i.size && `سایز ${i.size}`, i.color].filter(Boolean).join(" · ")}</small>
                  <div className="qty">
                    <button type="button" onClick={() => setQty(i.variantId, i.qty + 1)} aria-label="افزایش">+</button>
                    <span style={{ minWidth: 22, textAlign: "center" }}>{fa(i.qty)}</span>
                    <button type="button" onClick={() => setQty(i.variantId, i.qty - 1)} aria-label="کاهش">−</button>
                  </div>
                </div>
                <div style={{ textAlign: "end" }}>
                  <div className="price">{toman(i.price * i.qty)}</div>
                  <button className="rm" type="button" onClick={() => remove(i.variantId)}>حذف</button>
                </div>
              </div>
            ))
          ) : (
            <div className="empty">
              سبد خرید شما خالی است.
              <br />
              <br />
              <a className="btn lt" href="/shop" onClick={() => setDrawer(false)}>دیدن کالکشن</a>
            </div>
          )}
        </div>
        {items.length > 0 && (
          <div className="df">
            <div className="row"><span>جمع خرید</span><span className="price">{toman(sub)}</span></div>
            <a className="btn full" href="/checkout">ادامهٔ خرید</a>
          </div>
        )}
      </aside>
    </>
  );
}

export function Newsletter() {
  const [msg, setMsg] = useState("");
  return (
    <>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const f = e.currentTarget;
          const contact = (f.elements.namedItem("contact") as HTMLInputElement).value;
          const r = await fetch("/api/newsletter", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ contact }) });
          const j = await r.json().catch(() => ({}));
          setMsg(j.message ?? "خطا؛ دوباره تلاش کنید");
          if (j.ok) f.reset();
        }}
      >
        <label className="sr" htmlFor="nl">ایمیل یا شمارهٔ موبایل</label>
        <input id="nl" name="contact" required placeholder="ایمیل یا شمارهٔ موبایل" />
        <button className="btn iv" type="submit">عضویت</button>
      </form>
      <p className="msg" aria-live="polite">{msg}</p>
    </>
  );
}

/** ظاهر شدن نرم بخش‌ها هنگام اسکرول و حرکت آرام هیرو. فقط عناصر پایین صفحه پنهان می‌شوند (بدون چشمک). */
export function Motion() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver(
      (en) => en.forEach((e) => e.isIntersecting && (e.target.classList.add("in"), io.unobserve(e.target))),
      { rootMargin: "0px 0px -8% 0px" },
    );
    document.querySelectorAll<HTMLElement>(".sh, .cats .cat, .grid > .pc, .edit .fig, .edit .tx, .svc > div, .news .w > div, .cat-banner, .related, .look-card, .look-fig, .reviews").forEach((el, i) => {
      if (el.getBoundingClientRect().top > window.innerHeight) {
        el.classList.add("rv");
        if (el.matches(".pc, .cat, .svc > div")) el.style.transitionDelay = `${(i % 4) * 80}ms`;
        io.observe(el);
      }
    });
    const fig = document.querySelector<HTMLElement>(".hero .fig");
    let tick = false;
    const onScroll = () => {
      if (!fig || tick || window.innerWidth <= 820) return;
      tick = true;
      requestAnimationFrame(() => {
        fig.style.transform = `translate3d(0,${(Math.min(window.scrollY, 900) * 0.12).toFixed(1)}px,0)`;
        tick = false;
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      io.disconnect();
      window.removeEventListener("scroll", onScroll);
    };
  }, []);
  return null;
}
