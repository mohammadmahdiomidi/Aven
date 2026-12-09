"use client";
/** اجزای کوچک تعاملی فروشگاه: دکمهٔ سبد، جست‌وجو، قلب، سبد کشویی، خبرنامه، حرکت هنگام اسکرول. */
import { useEffect, useRef, useState } from "react";
import { Icon } from "../Icons";
import { useStore } from "./Store";

const fa = (n: number) => n.toLocaleString("fa-IR");
const toman = (n: number) => `${fa(n)} تومان`;

/** انیمیشن «پرواز به سبد»: تصویر کوچک محصول با قوس به آیکون سبد می‌رود و آیکون می‌تپد. */
export function flyToBag(from: HTMLElement | null, src: string) {
  const bag = document.querySelector<HTMLElement>(".bag-btn");
  if (!from || !bag || document.documentElement.dataset.motion === "off" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const a = from.getBoundingClientRect();
  const b = bag.getBoundingClientRect();
  const size = Math.min(120, a.width * 0.4);
  const el = document.createElement("div");
  el.className = "fly";
  if (src) el.style.backgroundImage = `url("${src}")`;
  el.style.cssText += `left:${a.left + a.width / 2 - size / 2}px;top:${a.top + a.height / 2 - size / 2}px;width:${size}px;height:${size * 1.25}px`;
  document.body.appendChild(el);
  const dx = b.left + b.width / 2 - (a.left + a.width / 2);
  const dy = b.top + b.height / 2 - (a.top + a.height / 2);
  const anim = el.animate(
    [
      { transform: "translate(0,0) scale(1)", opacity: 1 },
      { transform: `translate(${dx * 0.55}px, ${dy * 0.55 - 120}px) scale(.55) rotate(-8deg)`, opacity: 1, offset: 0.55 },
      { transform: `translate(${dx}px, ${dy}px) scale(.12)`, opacity: 0.3 },
    ],
    { duration: 900, easing: "cubic-bezier(.5,0,.2,1)" },
  );
  anim.onfinish = () => {
    el.remove();
    bag.animate([{ transform: "scale(1)" }, { transform: "scale(1.25)" }, { transform: "scale(1)" }], { duration: 420, easing: "ease-out" });
  };
}

export function CartButton() {
  const { count, setDrawer } = useStore();
  return (
    <button className="ib bag-btn" type="button" onClick={() => setDrawer(true)} aria-label="سبد خرید">
      <Icon name="bag" />
      {count > 0 && <b>{fa(count)}</b>}
    </button>
  );
}

export function SearchToggle() {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [items, setItems] = useState<{ name: string; slug: string; image: string; price: number; category: string }[]>([]);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (open) ref.current?.focus();
  }, [open]);
  useEffect(() => {
    if (q.trim().length < 2) return setItems([]);
    const ctl = new AbortController();
    const t = window.setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(q)}`, { signal: ctl.signal })
        .then((r) => r.json())
        .then((j) => setItems(j.items ?? []))
        .catch(() => {});
    }, 220);
    return () => {
      window.clearTimeout(t);
      ctl.abort();
    };
  }, [q]);
  return (
    <>
      <button className="ib" type="button" aria-expanded={open} aria-label="جست‌وجو" onClick={() => setOpen(!open)}>
        <Icon name="search" />
      </button>
      {open && (
        <div className="search-bar" style={{ position: "absolute", insetInline: 0, top: "100%", background: "var(--iv)" }}>
          <form className="w" action="/shop" role="search">
            <label className="sr" htmlFor="q">جست‌وجو در محصولات</label>
            <input ref={ref} id="q" className="field" name="q" placeholder="جست‌وجو در محصولات" autoComplete="off" value={q} onChange={(e) => setQ(e.target.value)} aria-controls="q-sug" />
            <button className="btn" type="submit">جست‌وجو</button>
          </form>
          {items.length > 0 && (
            <ul className="w sug" id="q-sug" role="listbox">
              {items.map((it) => (
                <li key={it.slug} role="option" aria-selected="false">
                  <a href={`/p/${it.slug}`}>
                    {it.image ? <img src={it.image} alt="" /> : <span className="ph" />}
                    <span><b>{it.name}</b><small>{it.category}</small></span>
                    <span className="price">{it.price.toLocaleString("fa-IR")} تومان</span>
                  </a>
                </li>
              ))}
            </ul>
          )}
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
export function Motion({ level = "full" }: { level?: "full" | "subtle" | "off" }) {
  useEffect(() => {
    document.documentElement.dataset.motion = level;
    if (level === "off" || window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
    const cleanups: (() => void)[] = [];

    // ظاهر شدن نرم بخش‌ها هنگام اسکرول (فقط عناصر پایین صفحه)
    const io = new IntersectionObserver(
      (en) => en.forEach((e) => e.isIntersecting && (e.target.classList.add("in"), io.unobserve(e.target))),
      { rootMargin: "0px 0px -8% 0px" },
    );
    document
      .querySelectorAll<HTMLElement>(
        ".sh, .cats .cat, .grid > .pc, .edit .fig, .edit .tx, .svc > div, .news .w > div, .cat-banner, .related, .look-card, .look-fig, .reviews, .occ li, .story-tx, .rv-home li, .ig li, .page-title, .post-card, .trust-grid > div, .cards3 > .card, .prose > *, .details-strip, .foot .cols > div",
      )
      .forEach((el, i) => {
        if (el.getBoundingClientRect().top > window.innerHeight) {
          el.classList.add("rv");
          if (el.matches(".pc, .cat, .svc > div, .occ li, .rv-home li, .ig li")) el.style.transitionDelay = `${(i % 4) * 80}ms`;
          io.observe(el);
        }
      });
    cleanups.push(() => io.disconnect());

    // پارالاکس هیرو و عکس داستان
    const fig = document.querySelector<HTMLElement>(".hero .fig");
    const story = document.querySelector<HTMLElement>(".story > img, .story-art");
    let tick = false;
    const onScroll = () => {
      if (tick || window.innerWidth <= 820) return;
      tick = true;
      requestAnimationFrame(() => {
        if (fig) fig.style.transform = `translate3d(0,${(Math.min(window.scrollY, 900) * 0.12).toFixed(1)}px,0)`;
        if (story) {
          const r = story.parentElement!.getBoundingClientRect();
          const k = (r.top + r.height / 2 - window.innerHeight / 2) / window.innerHeight;
          story.style.transform = `translate3d(0,${(k * -60).toFixed(1)}px,0) scale(1.12)`;
        }
        tick = false;
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    cleanups.push(() => window.removeEventListener("scroll", onScroll));

    // نوار طلایی پیشرفت خواندن در صفحه‌های متنی و ژورنال
    const prose = document.querySelector<HTMLElement>(".prose, .post-body");
    if (prose) {
      const bar = document.createElement("div");
      bar.className = "read-bar";
      document.body.appendChild(bar);
      const upd = () => {
        const r = prose.getBoundingClientRect();
        const k = Math.max(0, Math.min(1, -r.top / Math.max(1, r.height - window.innerHeight * 0.6)));
        bar.style.transform = `scaleX(${k.toFixed(3)})`;
      };
      upd();
      window.addEventListener("scroll", upd, { passive: true });
      cleanups.push(() => {
        window.removeEventListener("scroll", upd);
        bar.remove();
      });
    }

    // لوک‌بوک: عمق (عکس‌ها آهسته‌تر از صفحه حرکت می‌کنند)
    const depth = [...document.querySelectorAll<HTMLElement>(".look-card .fig img, .look-fig img")];
    if (depth.length && window.innerWidth > 820) {
      const upd = () =>
        depth.forEach((img) => {
          const r = img.parentElement!.getBoundingClientRect();
          if (r.bottom < 0 || r.top > window.innerHeight) return;
          const k = (r.top + r.height / 2 - window.innerHeight / 2) / window.innerHeight;
          img.style.transform = `translate3d(0,${(k * -40).toFixed(1)}px,0) scale(1.1)`;
        });
      upd();
      window.addEventListener("scroll", upd, { passive: true });
      cleanups.push(() => window.removeEventListener("scroll", upd));
    }

    if (level === "full" && window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
      // اسکرول نرم (فقط دسکتاپ)
      let lenis: { raf: (t: number) => void; destroy: () => void } | null = null;
      let raf = 0;
      import("lenis")
        .then(({ default: Lenis }) => {
          lenis = new Lenis({
            duration: 1.1,
            smoothWheel: true,
            // سبد کشویی و پنجره‌ها اسکرول خودشان را دارند
            prevent: (node: HTMLElement) => !!node.closest?.(".drawer, .veil, dialog, [data-lenis-prevent], .search-bar, .scroll"),
          });
          const loop = (t: number) => {
            lenis?.raf(t);
            raf = requestAnimationFrame(loop);
          };
          raf = requestAnimationFrame(loop);
        })
        .catch(() => {});
      cleanups.push(() => {
        cancelAnimationFrame(raf);
        lenis?.destroy();
      });

      // کارت محصول و عکس محصول: چرخش سه‌بعدی نرم با نشانگر؛ دکمه‌ها: کشش مغناطیسی
      const onMove = (e: PointerEvent) => {
        const t = e.target as HTMLElement;
        const card = t.closest<HTMLElement>(".pc .ph, .tilt, .post-card .fig, .look-card .fig, .occ a, .rv-home li");
        if (card) {
          const r = card.getBoundingClientRect();
          const x = (e.clientX - r.left) / r.width - 0.5;
          const y = (e.clientY - r.top) / r.height - 0.5;
          card.style.transform = `perspective(900px) rotateY(${(x * 7).toFixed(2)}deg) rotateX(${(-y * 7).toFixed(2)}deg) translateZ(0)`;
          card.style.setProperty("--gx", `${((x + 0.5) * 100).toFixed(1)}%`);
          card.style.setProperty("--gy", `${((y + 0.5) * 100).toFixed(1)}%`);
          card.classList.add("tilting");
        }
        const btn = t.closest<HTMLElement>(".btn:not(.full)");
        if (btn) {
          const r = btn.getBoundingClientRect();
          btn.style.transform = `translate(${((e.clientX - r.left - r.width / 2) * 0.12).toFixed(1)}px, ${((e.clientY - r.top - r.height / 2) * 0.2).toFixed(1)}px)`;
        }
      };
      const onOut = (e: PointerEvent) => {
        const t = e.target as HTMLElement;
        const card = t.closest<HTMLElement>(".pc .ph, .tilt, .post-card .fig, .look-card .fig, .occ a, .rv-home li");
        if (card && !card.contains(e.relatedTarget as Node)) {
          card.style.transform = "";
          card.classList.remove("tilting");
        }
        const btn = t.closest<HTMLElement>(".btn");
        if (btn && !btn.contains(e.relatedTarget as Node)) btn.style.transform = "";
      };
      document.addEventListener("pointermove", onMove, { passive: true });
      document.addEventListener("pointerout", onOut, { passive: true });
      cleanups.push(() => {
        document.removeEventListener("pointermove", onMove);
        document.removeEventListener("pointerout", onOut);
      });
    }
    return () => cleanups.forEach((f) => f());
  }, [level]);
  return null;
}

/** ورود سینمایی: اولین بار در هر نشست، پردهٔ مشکی با لوگوی طلایی کنار می‌رود (فقط CSS؛ بدون مکث بارگذاری). */
export function Intro() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    // فقط صفحهٔ اول؛ کسی که از اینستاگرام مستقیم به محصول می‌آید منتظر نمی‌ماند
    if (window.location.pathname !== "/" || document.documentElement.dataset.motion !== "full" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    try {
      if (sessionStorage.getItem("aven-intro")) return;
      sessionStorage.setItem("aven-intro", "1");
    } catch {
      return;
    }
    setShow(true);
    const t = window.setTimeout(() => setShow(false), 2300);
    return () => window.clearTimeout(t);
  }, []);
  if (!show) return null;
  return (
    <div className="intro" aria-hidden="true" onClick={() => setShow(false)}>
      <div className="intro-in">
        <span className="lg">Aven</span>
        <span className="ln" />
        <span className="lc">COLLECTION</span>
      </div>
    </div>
  );
}

/** منبع ورود، کد دعوت و آمار بازدید. روی همهٔ صفحه‌های فروشگاه. */
export function Track() {
  useEffect(() => {
    const productId = Number(document.querySelector<HTMLElement>("[data-pid]")?.dataset.pid) || 0;
    const u = new URL(window.location.href);
    const set = (k: string, v: string, days: number) => (document.cookie = `${k}=${encodeURIComponent(v)}; path=/; max-age=${days * 86400}; samesite=lax`);
    let src = u.searchParams.get("utm_source") || u.searchParams.get("src") || "";
    const camp = u.searchParams.get("utm_campaign") || u.searchParams.get("c") || "";
    const ref = u.searchParams.get("ref") || "";
    if (!src && document.referrer) {
      try {
        const h = new URL(document.referrer).hostname.replace(/^www\./, "");
        if (h && h !== window.location.hostname.replace(/^www\./, "")) src = /google\./.test(h) ? "google" : /instagram/.test(h) ? "instagram" : /torob/.test(h) ? "torob" : h;
      } catch {}
    }
    if (src) set("aven_src", JSON.stringify({ s: src.slice(0, 60), c: camp.slice(0, 80) }), 30);
    if (ref) {
      set("aven_ref", ref.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12), 30);
      if (!src) set("aven_src", JSON.stringify({ s: "دعوت دوستان", c: "" }), 30);
    }
    navigator.sendBeacon?.("/api/t", new Blob([JSON.stringify({ e: "view", p: productId, s: src || (ref ? "دعوت دوستان" : "") })], { type: "application/json" }));
  }, []);
  return null;
}

export const beacon = (e: string, p = 0) => {
  try {
    navigator.sendBeacon?.("/api/t", new Blob([JSON.stringify({ e, p })], { type: "application/json" }));
  } catch {}
};

/** «اخیراً دیده‌اید»: در localStorage مرورگر (حداکثر ۱۲)؛ محصول فعلی ثبت و از فهرست حذف می‌شود. */
type Seen = { id: number; slug: string; name: string; image: string; price: number };
export function RecentlyViewed({ current }: { current?: Seen }) {
  const [list, setList] = useState<Seen[]>([]);
  useEffect(() => {
    try {
      const prev: Seen[] = JSON.parse(localStorage.getItem("aven-seen") || "[]");
      const next = current ? [current, ...prev.filter((x) => x.id !== current.id)].slice(0, 12) : prev;
      localStorage.setItem("aven-seen", JSON.stringify(next));
      setList(next.filter((x) => x.id !== current?.id).slice(0, 6));
    } catch {}
  }, [current]);
  if (!list.length) return null;
  return (
    <section className="seen">
      <div className="sh"><h2>اخیراً دیده‌اید</h2></div>
      <div className="seen-row">
        {list.map((x) => (
          <a key={x.id} href={`/p/${x.slug}`}>
            <div className="fig">{x.image && <img src={x.image} alt="" loading="lazy" />}</div>
            <span>{x.name}</span>
            <small>{x.price.toLocaleString("fa-IR")} تومان</small>
          </a>
        ))}
      </div>
    </section>
  );
}

/** نوار شمارش معکوس تخفیف زمان‌دار. */
export function Countdown({ name, endsAt }: { name: string; endsAt: string }) {
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setLeft(Math.max(0, new Date(endsAt).getTime() - Date.now()));
    tick();
    const t = window.setInterval(tick, 1000);
    return () => window.clearInterval(t);
  }, [endsAt]);
  if (left === 0) return null;
  const f = (n: number) => String(n).padStart(2, "0").replace(/\d/g, (x) => "۰۱۲۳۴۵۶۷۸۹"[+x]);
  const s = Math.floor((left ?? 0) / 1000);
  const d = Math.floor(s / 86400);
  return (
    <div className="cd-bar" role="timer">
      <span>{name}</span>
      {left !== null && (
        <b dir="ltr">
          {d > 0 && `${d.toLocaleString("fa-IR")} روز `}
          {f(Math.floor((s % 86400) / 3600))}:{f(Math.floor((s % 3600) / 60))}:{f(s % 60)}
        </b>
      )}
    </div>
  );
}

/** پس از پرداخت موفق، سبدی را که تا پرداخت نگه داشته شده بود خالی می‌کند. */
export function ClearPaidCart() {
  const { clear } = useStore();
  useEffect(() => {
    try {
      if (sessionStorage.getItem("aven-pending")) {
        sessionStorage.removeItem("aven-pending");
        clear();
      }
    } catch {
      /* */
    }
  }, [clear]);
  return null;
}

/** دکمهٔ «سؤال دارید؟» (صفحهٔ محصول، سبد و پرداخت) → تلگرام یا دایرکت اینستاگرام. */
export function HelpButton({ href }: { href: string }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const p = window.location.pathname;
    setShow(p.startsWith("/p/") || p.startsWith("/checkout") || p.startsWith("/cart"));
  }, []);
  if (!show || !href) return null;
  return (
    <a className="help-fab" href={href} target="_blank" rel="noopener">
      <span aria-hidden="true">?</span> سؤال دارید؟
    </a>
  );
}
