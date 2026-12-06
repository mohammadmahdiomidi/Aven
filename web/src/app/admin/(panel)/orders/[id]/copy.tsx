"use client";
import { useState } from "react";

export function CopyLink({ url }: { url: string }) {
  const [done, setDone] = useState(false);
  return (
    <div className="row">
      <input className="in ltr" readOnly value={url} onFocus={(e) => e.currentTarget.select()} style={{ flex: 1, minWidth: 220 }} />
      <button type="button" className="btn sm" onClick={async () => { await navigator.clipboard.writeText(url).catch(() => {}); setDone(true); setTimeout(() => setDone(false), 1500); }}>{done ? "کپی شد ✓" : "کپی لینک"}</button>
    </div>
  );
}
