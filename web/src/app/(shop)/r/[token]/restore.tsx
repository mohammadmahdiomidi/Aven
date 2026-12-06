"use client";
import { useEffect } from "react";
import { KEY, type CartItem } from "@/components/shop/Store";

export function Restore({ items }: { items: CartItem[] }) {
  useEffect(() => {
    if (items.length) {
      try {
        localStorage.setItem(KEY, JSON.stringify(items));
      } catch {}
      window.location.replace("/checkout");
    }
  }, [items]);
  return (
    <div className="w band" style={{ textAlign: "center" }}>
      {items.length ? <p className="muted">در حال باز کردن سبد خرید شما…</p> : (
        <>
          <h1 className="page-title">این سبد دیگر در دسترس نیست</h1>
          <p className="muted">ممکن است خرید را انجام داده باشید یا محصولات آن تمام شده باشند.</p>
          <a className="btn" href="/shop">دیدن کالکشن</a>
        </>
      )}
    </div>
  );
}
