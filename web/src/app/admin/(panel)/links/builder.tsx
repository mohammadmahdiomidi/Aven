"use client";
import { useState } from "react";

export function LinkBuilder({ site }: { site: string }) {
  const [path, setPath] = useState("/");
  const [src, setSrc] = useState("instagram");
  const [camp, setCamp] = useState("");
  const [ok, setOk] = useState(false);
  const clean = (s: string) => s.trim().replace(/\s+/g, "-").slice(0, 60);
  const p = path.startsWith("/") ? path : `/${path}`;
  const q = new URLSearchParams({ src: clean(src), ...(camp.trim() ? { c: clean(camp) } : {}) });
  const url = `${site}${p}${p.includes("?") ? "&" : "?"}${q}`;
  return (
    <div className="box" style={{ display: "grid", gap: 12 }}>
      <h2 style={{ margin: 0 }}>ساخت لینک</h2>
      <div className="g3">
        <label className="f">صفحه (مثل / یا /p/نامک یا /c/party)<input className="in ltr" value={path} onChange={(e) => setPath(e.target.value)} /></label>
        <label className="f">منبع (مثل instagram، story، mahsa-style)<input className="in ltr" value={src} onChange={(e) => setSrc(e.target.value)} list="srcs" /></label>
        <label className="f">کمپین (اختیاری، مثل yalda1405)<input className="in ltr" value={camp} onChange={(e) => setCamp(e.target.value)} /></label>
      </div>
      <datalist id="srcs"><option value="instagram" /><option value="instagram-story" /><option value="instagram-bio" /><option value="telegram" /><option value="whatsapp" /><option value="sms" /></datalist>
      <div className="row">
        <input className="in ltr" readOnly value={url} style={{ flex: 1, minWidth: 260 }} onFocus={(e) => e.currentTarget.select()} />
        <button type="button" className="btn sm" onClick={async () => { await navigator.clipboard.writeText(url).catch(() => {}); setOk(true); setTimeout(() => setOk(false), 1500); }}>{ok ? "کپی شد ✓" : "کپی"}</button>
      </div>
    </div>
  );
}
