"use client";
/** ویرایشگر لوک‌بوک: عکس‌ها + نقطه‌های محصول روی هر عکس (کلیک روی عکس = نقطهٔ تازه). */
import { useState } from "react";
import { upload } from "./Media";

type Spot = { x: number; y: number; productId: number };
type Img = { mediaId: number; url: string; spots: Spot[] };

export function LookEditor({ initial, products }: { initial: Img[]; products: { id: number; name: string }[] }) {
  const [imgs, setImgs] = useState<Img[]>(initial);
  const [status, setStatus] = useState("");
  const [pick, setPick] = useState<{ i: number; x: number; y: number } | null>(null);
  const out = imgs.map((m) => ({ mediaId: m.mediaId, spots: m.spots }));
  const upd = (i: number, f: (m: Img) => Img) => setImgs((l) => l.map((m, j) => (j === i ? f(m) : m)));
  const move = (i: number, d: number) => setImgs((l) => {
    const n = [...l];
    const j = i + d;
    if (j < 0 || j >= n.length) return l;
    [n[i], n[j]] = [n[j], n[i]];
    return n;
  });
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <input type="hidden" name="images" value={JSON.stringify(out)} />
      <p className="note" style={{ margin: 0 }}>روی هر عکس، جای لباس را کلیک کنید و محصولش را انتخاب کنید. اولین عکس کاور لوک است.</p>
      {imgs.map((m, i) => (
        <div key={m.mediaId} className="look-ed">
          <div className="look-img" onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            setPick({ i, x: Math.round(((e.clientX - r.left) / r.width) * 1000) / 10, y: Math.round(((e.clientY - r.top) / r.height) * 1000) / 10 });
          }}>
            <img src={m.url} alt="" />
            {m.spots.map((s, k) => (
              <span key={k} className="spot" style={{ left: `${s.x}%`, top: `${s.y}%` }} title={products.find((p) => p.id === s.productId)?.name}>{k + 1}</span>
            ))}
            {pick?.i === i && <span className="spot new" style={{ left: `${pick.x}%`, top: `${pick.y}%` }}>+</span>}
          </div>
          <div style={{ display: "grid", gap: 8, alignContent: "start" }}>
            {pick?.i === i && (
              <select className="in" autoFocus defaultValue="" onChange={(e) => {
                const pid = Number(e.target.value);
                if (pid) upd(i, (x) => ({ ...x, spots: [...x.spots, { x: pick.x, y: pick.y, productId: pid }] }));
                setPick(null);
              }}>
                <option value="">محصول این نقطه را انتخاب کنید…</option>
                {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            )}
            {m.spots.map((s, k) => (
              <div key={k} className="row">
                <span className="pill">{k + 1}</span>
                <span style={{ flex: 1 }}>{products.find((p) => p.id === s.productId)?.name ?? "؟"}</span>
                <button type="button" className="btn bad sm" onClick={() => upd(i, (x) => ({ ...x, spots: x.spots.filter((_, j) => j !== k) }))}>×</button>
              </div>
            ))}
            <div className="row">
              <button type="button" className="btn lt sm" onClick={() => move(i, -1)}>بالاتر</button>
              <button type="button" className="btn lt sm" onClick={() => move(i, 1)}>پایین‌تر</button>
              <button type="button" className="btn bad sm" onClick={() => setImgs((l) => l.filter((_, j) => j !== i))}>حذف عکس</button>
            </div>
          </div>
        </div>
      ))}
      <label className="drop">
        + افزودن عکس‌های لوک
        <input type="file" multiple accept="image/*" onChange={async (e) => {
          if (!e.target.files?.length) return;
          try {
            const up = await upload(e.target.files, setStatus);
            setImgs((l) => [...l, ...up.map((u) => ({ mediaId: u.id, url: u.url, spots: [] }))]);
          } catch (err) {
            setStatus(err instanceof Error ? err.message : "خطا");
          }
          e.target.value = "";
        }} />
      </label>
      {status && <p className="note">{status}</p>}
    </div>
  );
}
