"use client";
import { useMemo, useState } from "react";
import { calendar, servesDestination } from "@/lib/business-days";
import { createManualOrder } from "./action";

type V = { id: number; label: string; price: number; stock: number };
const t = (n: number) => `${n.toLocaleString("fa-IR")} تومان`;

export function ManualOrder({ variants, shipping, provinces, holidays }: { holidays: string; variants: V[]; shipping: { id: number; name: string; cost: number; cities: string; provinces: string; cutoffHour: number }[]; provinces: string[] }) {
  const [city, setCity] = useState("");
  const [province, setProvince] = useState("تهران");
  const working = calendar(holidays);
  const methods = shipping.filter(m => servesDestination(m, province, city, new Date(), working));
  const [lines, setLines] = useState<{ id: number; qty: number }[]>([]);
  const [q, setQ] = useState("");
  const [paid, setPaid] = useState(false);
  const found = useMemo(() => (q.trim() ? variants.filter((v) => v.label.includes(q.trim())).slice(0, 12) : []), [q, variants]);
  const sub = lines.reduce((a, l) => a + (variants.find((v) => v.id === l.id)?.price ?? 0) * l.qty, 0);
  return (
    <form action={createManualOrder}>
      <input type="hidden" name="items" value={JSON.stringify(lines)} />
      <div className="cols">
        <div>
          <div className="box">
            <h2>اقلام</h2>
            <input className="in" placeholder="جست‌وجوی محصول، سایز یا رنگ…" value={q} onChange={(e) => setQ(e.target.value)} />
            {found.length > 0 && (
              <div style={{ display: "grid", gap: 4, margin: "8px 0" }}>
                {found.map((v) => (
                  <button type="button" key={v.id} className="btn lt sm" style={{ justifyContent: "space-between" }} disabled={v.stock <= 0}
                    onClick={() => { setLines((ls) => (ls.some((l) => l.id === v.id) ? ls : [...ls, { id: v.id, qty: 1 }])); setQ(""); }}>
                    <span>{v.label}</span><span className="note">{v.stock > 0 ? `${v.stock.toLocaleString("fa-IR")} موجود — ${t(v.price)}` : "ناموجود"}</span>
                  </button>
                ))}
              </div>
            )}
            <table className="tbl" style={{ marginTop: 10 }}>
              <tbody>
                {lines.map((l) => {
                  const v = variants.find((x) => x.id === l.id)!;
                  return (
                    <tr key={l.id}>
                      <td>{v.label}</td>
                      <td style={{ width: 90 }}><input className="in ltr" type="number" min={1} max={v.stock} value={l.qty} onChange={(e) => setLines((ls) => ls.map((x) => (x.id === l.id ? { ...x, qty: Math.max(1, Math.min(v.stock, Number(e.target.value) || 1)) } : x)))} /></td>
                      <td className="num">{t(v.price * l.qty)}</td>
                      <td><button type="button" className="btn bad sm" onClick={() => setLines((ls) => ls.filter((x) => x.id !== l.id))}>×</button></td>
                    </tr>
                  );
                })}
                {!lines.length && <tr><td className="note">محصولی اضافه نشده.</td></tr>}
              </tbody>
            </table>
            <p className="note">جمع اقلام: {t(sub)}</p>
          </div>
          <div className="box" style={{ display: "grid", gap: 12 }}>
            <h2 style={{ margin: 0 }}>گیرنده</h2>
            <div className="g2">
              <label className="f">نام و نام خانوادگی<input className="in" name="name" required /></label>
              <label className="f">موبایل<input className="in ltr" name="mobile" required /></label>
              <label className="f">استان<select className="in" name="province" value={province} onChange={e => setProvince(e.target.value)}>{provinces.map((p) => <option key={p}>{p}</option>)}</select></label>
              <label className="f">شهر<input className="in" name="city" value={city} onChange={e => setCity(e.target.value)} required /></label>
            </div>
            <label className="f">نشانی کامل<textarea className="in" name="address" required rows={2} /></label>
            <div className="g2">
              <label className="f">کد پستی<input className="in ltr" name="postcode" /></label>
              <label className="f">یادداشت داخلی<input className="in" name="adminNote" placeholder="مثلاً: دایرکت اینستاگرام @…" /></label>
            </div>
            <label className="chk"><input type="checkbox" name="isGift" /> ارسال به‌عنوان هدیه (بدون قیمت در بسته)</label>
          </div>
        </div>
        <div>
          <div className="box" style={{ display: "grid", gap: 12 }}>
            <label className="f">کانال فروش
              <select className="in" name="channel" defaultValue="instagram">
                <option value="instagram">اینستاگرام</option>
                <option value="phone">تلفن / واتس‌اپ</option>
                <option value="store">حضوری</option>
              </select>
            </label>
            <label className="f">روش ارسال
              <select className="in" name="shippingId" required>{methods.map((s) => <option key={s.id} value={s.id}>{s.name} — {s.cost ? t(s.cost) : "رایگان"}</option>)}</select>
            </label>
            <label className="f">کد تخفیف (اختیاری)<input className="in ltr" name="coupon" /></label>
            <label className="f">تخفیف دستی (تومان، اختیاری)<input className="in ltr" name="manualDiscount" inputMode="numeric" /></label>
            <label className="chk"><input type="checkbox" name="paid" checked={paid} onChange={(e) => setPaid(e.target.checked)} /> پول را گرفته‌ام (کارت‌به‌کارت / نقد)</label>
            {paid ? (
              <label className="f">شمارهٔ پیگیری یا توضیح پرداخت<input className="in" name="paymentRef" required placeholder="مثلاً پیگیری کارت‌به‌کارت ۱۲۳۴۵۶" /></label>
            ) : (
              <p className="note">پس از ثبت، لینک پرداخت آنلاین نمایش داده می‌شود تا برای مشتری بفرستید (و اگر الگوی وضعیت سفارش تنظیم باشد، پیامک هم می‌شود).</p>
            )}
            <button className="btn" disabled={!lines.length}>ثبت سفارش</button>
          </div>
        </div>
      </div>
    </form>
  );
}
