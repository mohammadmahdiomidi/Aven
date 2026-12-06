"use client";
/** ورود یا ثبت‌نام با موبایل و کد پیامکی. */
import { useState } from "react";

export function Login({ next }: { next: string }) {
  const [step, setStep] = useState<"mobile" | "code">("mobile");
  const [mobile, setMobile] = useState("");
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function post(url: string, data: object) {
    setBusy(true);
    const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
    const j = await r.json().catch(() => ({ ok: false, message: "خطای شبکه" }));
    setBusy(false);
    return j;
  }

  return (
    <div className="otp panel">
      <h2 style={{ fontSize: 26, marginBottom: 16 }}>ورود یا ثبت‌نام</h2>
      {step === "mobile" ? (
        <form
          style={{ display: "grid", gap: 14 }}
          onSubmit={async (e) => {
            e.preventDefault();
            const j = await post("/api/otp/send", { mobile });
            setMsg(j.message ?? "");
            if (j.ok) setStep("code");
          }}
        >
          <label className="f">شمارهٔ موبایل
            <input className="field" value={mobile} onChange={(e) => setMobile(e.target.value)} inputMode="tel" autoComplete="tel" dir="ltr" placeholder="09121234567" required autoFocus />
          </label>
          <button className="btn" type="submit" disabled={busy}>دریافت کد</button>
        </form>
      ) : (
        <form
          style={{ display: "grid", gap: 14 }}
          onSubmit={async (e) => {
            e.preventDefault();
            const j = await post("/api/otp/verify", { mobile, code });
            if (j.ok) window.location.href = next;
            else setMsg(j.message ?? "");
          }}
        >
          <label className="f">کد ۶ رقمی
            <input className="field code-in" value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" dir="ltr" maxLength={6} required autoFocus />
          </label>
          <button className="btn" type="submit" disabled={busy}>ورود</button>
          <button className="link" type="button" onClick={() => (setStep("mobile"), setMsg(""))}>تغییر شماره یا ارسال دوباره</button>
        </form>
      )}
      <p className="note" aria-live="polite" style={{ minHeight: "1.6em" }}>{msg}</p>
    </div>
  );
}
