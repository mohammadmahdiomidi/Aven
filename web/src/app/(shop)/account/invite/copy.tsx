"use client";
import { useState } from "react";

export function CopyBox({ text, share }: { text: string; share: string }) {
  const [ok, setOk] = useState(false);
  return (
    <div style={{ display: "grid", gap: 10, margin: "18px 0" }}>
      <input className="field ltr" readOnly value={text} onFocus={(e) => e.currentTarget.select()} />
      <div className="btns">
        <button type="button" className="btn" onClick={async () => { await navigator.clipboard.writeText(text).catch(() => {}); setOk(true); setTimeout(() => setOk(false), 1500); }}>{ok ? "کپی شد ✓" : "کپی لینک"}</button>
        <a className="btn lt" href={`https://wa.me/?text=${encodeURIComponent(share)}`} target="_blank" rel="noopener">ارسال در واتس‌اپ</a>
        <a className="btn lt" href={`https://t.me/share/url?url=${encodeURIComponent(text)}&text=${encodeURIComponent(share)}`} target="_blank" rel="noopener">تلگرام</a>
      </div>
    </div>
  );
}
