"use client";
/**
 * وضعیت سمت مرورگر: سبد خرید (localStorage)، علاقه‌مندی‌ها (سرور)، سبد کشویی و پیام کوتاه.
 * قیمت نهایی همیشه در سرور حساب می‌شود (/api/cart/price)؛ اطلاعات اینجا فقط برای نمایش سریع است.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

export type CartItem = { variantId: number; qty: number; name: string; slug: string; image: string; price: number; size: string; color: string };

type Ctx = {
  items: CartItem[];
  count: number;
  add: (item: CartItem) => void;
  setQty: (variantId: number, qty: number) => void;
  remove: (variantId: number) => void;
  clear: () => void;
  drawer: boolean;
  setDrawer: (b: boolean) => void;
  wish: number[];
  toggleWish: (productId: number) => Promise<void>;
  toast: (msg: string) => void;
  freeShippingOver: number;
};

const StoreCtx = createContext<Ctx | null>(null);
export const useStore = () => {
  const c = useContext(StoreCtx);
  if (!c) throw new Error("StoreProvider missing");
  return c;
};

export const KEY = "aven-cart";

export function StoreProvider({ children, freeShippingOver }: { children: React.ReactNode; freeShippingOver: number }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [drawer, setDrawerState] = useState(false);
  const [wish, setWish] = useState<number[]>([]);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) setItems(JSON.parse(raw));
    } catch {}
    fetch("/api/wishlist").then((r) => r.json()).then((j) => setWish(j.ids ?? [])).catch(() => {});
  }, []);

  const persist = useCallback((next: CartItem[]) => {
    setItems(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {}
  }, []);

  const toast = useCallback((m: string) => {
    setMsg(m);
    window.clearTimeout((toast as unknown as { t?: number }).t);
    (toast as unknown as { t?: number }).t = window.setTimeout(() => setMsg(""), 2400);
  }, []);

  const setDrawer = useCallback((b: boolean) => {
    setDrawerState(b);
    document.body.classList.toggle("lock", b);
  }, []);

  const value = useMemo<Ctx>(
    () => ({
      items,
      count: items.reduce((a, i) => a + i.qty, 0),
      add: (item) => {
        const ex = items.find((i) => i.variantId === item.variantId);
        persist(ex ? items.map((i) => (i.variantId === item.variantId ? { ...i, qty: Math.min(10, i.qty + item.qty) } : i)) : [...items, item]);
        setDrawer(true);
      },
      setQty: (id, qty) => persist(qty < 1 ? items.filter((i) => i.variantId !== id) : items.map((i) => (i.variantId === id ? { ...i, qty: Math.min(10, qty) } : i))),
      remove: (id) => persist(items.filter((i) => i.variantId !== id)),
      clear: () => persist([]),
      drawer,
      setDrawer,
      wish,
      toggleWish: async (productId) => {
        const r = await fetch("/api/wishlist", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: productId }) });
        const j = await r.json().catch(() => null);
        if (!j?.ok) return toast("خطا؛ دوباره تلاش کنید");
        setWish(j.ids);
        toast(j.on ? "به علاقه‌مندی‌ها اضافه شد" : "از علاقه‌مندی‌ها حذف شد");
      },
      toast,
      freeShippingOver,
    }),
    [items, drawer, wish, persist, setDrawer, toast, freeShippingOver],
  );

  return (
    <StoreCtx.Provider value={value}>
      {children}
      <div className={`toast${msg ? " on" : ""}`} role="status" aria-live="polite">
        {msg}
      </div>
    </StoreCtx.Provider>
  );
}
