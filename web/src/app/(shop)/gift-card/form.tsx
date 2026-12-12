"use client";
import { useState } from "react";
import { parseNonNegInt } from "@/lib/format";

const t = (n: number) => `${n.toLocaleString("fa-IR")} تومان`;

export function GiftForm({ amounts, min, max, me, validMonths }: { amounts: number[]; min: number; max: number; me: { name: string; mobile: string } | null; validMonths: number }) {
  const [amount, setAmount] = useState(amounts[1] ?? amounts[0] ?? min);
  const [custom, setCustom] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const value = custom.trim() ? parseNonNegInt(custom, 0) : amount;
  return (
    <form
      className="gift-form"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setErr("");
        const fd = Object.fromEntries(new FormData(e.currentTarget));
        const r = await fetch("/api/gift-card", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...fd, amount: value }) });
        const j = await r.json().catch(() => ({ ok: false, message: "خطای شبکه" }));
        if (j.ok) window.location.href = j.redirect;
        else {
          setErr(j.message);
          setBusy(false);
        }
      }}
    >
      <div className="lbl"><span>مبلغ کارت</span></div>
      <div className="chips">
        {amounts.map((a) => (
          <button key={a} type="button" className="chip" aria-pressed={!custom && amount === a} onClick={() => { setAmount(a); setCustom(""); }}>{t(a)}</button>
        ))}
      </div>
      {min > 0 && (
        <label className="f">یا مبلغ دلخواه ({t(min)} تا {t(max)})<input className="field ltr" inputMode="numeric" value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="مثلاً 7000000" /></label>
      )}
      <div className="g2-in">
        <label className="f">نام گیرنده<input className="field" name="recipientName" required maxLength={60} /></label>
        <label className="f">موبایل گیرنده<input className="field ltr" name="recipientMobile" required inputMode="tel" placeholder="09121234567" /></label>
      </div>
      <label className="f">پیام شما (اختیاری)<textarea className="field" name="message" maxLength={300} placeholder="تولدت مبارک…" /></label>
      <div className="g2-in">
        <label className="f">نام شما<input className="field" name="name" required defaultValue={me?.name} maxLength={80} /></label>
        <label className="f">موبایل شما<input className="field ltr" name="mobile" required defaultValue={me?.mobile} inputMode="tel" /></label>
      </div>
      <p className="note">کد کارت پس از پرداخت با پیامک برای گیرنده فرستاده می‌شود و در صفحهٔ سفارش شما هم نمایش داده می‌شود.{validMonths > 0 && ` اعتبار: ${validMonths.toLocaleString("fa-IR")} ماه.`}</p>
      {err && <p className="err" role="alert">{err}</p>}
      <button className="btn full" disabled={busy || !value}>{busy ? "در حال انتقال به درگاه…" : `پرداخت ${t(value || 0)}`}</button>
    </form>
  );
}
