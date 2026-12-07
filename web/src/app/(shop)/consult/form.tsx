"use client";
import { useState } from "react";

type Day = { day: string; slots: { iso: string; time: string }[] };
const faT = (s: string) => s.replace(/\d/g, (x) => "۰۱۲۳۴۵۶۷۸۹"[+x]);

export function ConsultForm({ days, me, productId, productName, method }: { days: Day[]; me: { name: string; mobile: string } | null; productId: number | null; productName: string; method: string }) {
  const [d, setD] = useState(0);
  const [at, setAt] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState("");
  if (done) return <div className="gift-box" style={{ textAlign: "center" }}><b>رزرو شما ثبت شد</b>{"\n"}{done}{"\n"}در زمان مشاوره از طریق {method} با شما تماس می‌گیریم.</div>;
  if (!days.length) return <p className="empty">فعلاً زمان خالی برای مشاوره نیست. لطفاً بعداً سر بزنید.</p>;
  return (
    <form
      className="gift-form"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!at) return setErr("یک زمان انتخاب کنید.");
        setBusy(true);
        setErr("");
        const fd = Object.fromEntries(new FormData(e.currentTarget));
        const r = await fetch("/api/consult", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...fd, at, productId }) });
        const j = await r.json().catch(() => ({ ok: false, message: "خطای شبکه" }));
        if (j.ok) setDone(j.label);
        else {
          setErr(j.message);
          setBusy(false);
        }
      }}
    >
      <div className="lbl"><span>روز</span></div>
      <div className="chips">
        {days.map((x, i) => <button key={x.day} type="button" className="chip" aria-pressed={d === i} onClick={() => { setD(i); setAt(""); }}>{x.day}</button>)}
      </div>
      <div className="lbl"><span>ساعت</span></div>
      <div className="chips">
        {days[d].slots.map((s) => <button key={s.iso} type="button" className="chip sm" aria-pressed={at === s.iso} onClick={() => setAt(s.iso)}>{faT(s.time)}</button>)}
      </div>
      <div className="g2-in">
        <label className="f">نام<input className="field" name="name" required defaultValue={me?.name} maxLength={60} /></label>
        <label className="f">موبایل<input className="field ltr" name="mobile" required defaultValue={me?.mobile} inputMode="tel" placeholder="09121234567" /></label>
      </div>
      <label className="f">دربارهٔ چه؟ (اختیاری)<textarea className="field" name="topic" maxLength={300} defaultValue={productName ? `دربارهٔ «${productName}»` : ""} placeholder="مثلاً سایز پیراهن مجلسی برای قد ۱۶۵" /></label>
      {err && <p className="err" role="alert">{err}</p>}
      <button className="btn full" disabled={busy}>{busy ? "در حال ثبت…" : "رزرو مشاوره"}</button>
    </form>
  );
}
