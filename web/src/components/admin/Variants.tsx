"use client";
/**
 * ماتریس تنوع محصول: سایزها × رنگ‌ها، با موجودی، قیمت جدا (اختیاری)، کد انبار و فعال/غیرفعال.
 * خروجی: input مخفی «variants» به شکل JSON که سرور بررسی و ذخیره می‌کند.
 */
import { useMemo, useState } from "react";
import { parseNonNegInt, toLatinDigits } from "@/lib/format";

export type VRow = { size: string; colorId: number | null; sku: string; stock: number; price: number | null; isActive: boolean };
type Color = { id: number; name: string; hex: string };

const key = (s: string, c: number | null) => `${s}|${c ?? ""}`;

export function Variants({ sizes, colors, initial, hasSizes: hs0 }: { sizes: string[]; colors: Color[]; initial: VRow[]; hasSizes: boolean }) {
  const [hasSizes, setHasSizes] = useState(hs0);
  const [selSizes, setSelSizes] = useState<string[]>(() => {
    const used = [...new Set(initial.map((v) => v.size).filter(Boolean))];
    return used.length ? sizes.filter((s) => used.includes(s)).concat(used.filter((s) => !sizes.includes(s))) : hs0 ? sizes.slice(1, 4) : [];
  });
  const [selColors, setSelColors] = useState<number[]>(() => [...new Set(initial.map((v) => v.colorId).filter((c): c is number => !!c))]);
  const [rows, setRows] = useState<Record<string, VRow>>(() => Object.fromEntries(initial.map((v) => [key(v.size, v.colorId), v])));
  const [bulk, setBulk] = useState("");

  const combos = useMemo(() => {
    const ss = hasSizes && selSizes.length ? selSizes : [""];
    const cs: (number | null)[] = selColors.length ? selColors : [null];
    return ss.flatMap((s) => cs.map((c) => ({ s, c })));
  }, [hasSizes, selSizes, selColors]);
  const row = (s: string, c: number | null): VRow => rows[key(s, c)] ?? { size: s, colorId: c, sku: "", stock: 0, price: null, isActive: true };
  const upd = (s: string, c: number | null, patch: Partial<VRow>) => setRows((r) => ({ ...r, [key(s, c)]: { ...row(s, c), ...patch } }));
  const out = combos.map(({ s, c }) => row(s, c));
  const total = out.filter((r) => r.isActive).reduce((a, r) => a + r.stock, 0);

  const toggle = <T,>(list: T[], x: T) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);

  return (
    <div style={{ display: "grid", gap: 12 }}>
      <input type="hidden" name="variants" value={JSON.stringify(out)} />
      <input type="hidden" name="hasSizes" value={hasSizes ? "1" : "0"} />
      <label className="chk"><input type="checkbox" checked={hasSizes} onChange={(e) => setHasSizes(e.target.checked)} /> این محصول سایز دارد</label>
      {hasSizes && (
        <div className="row">
          <span className="note">سایزها:</span>
          {sizes.map((s) => (
            <label key={s} className="chk" style={{ border: "1px solid var(--line)", borderRadius: 8, padding: "4px 10px" }}>
              <input type="checkbox" checked={selSizes.includes(s)} onChange={() => setSelSizes((l) => sizes.filter((x) => toggle(l, s).includes(x)))} /> {s}
            </label>
          ))}
        </div>
      )}
      <div className="row">
        <span className="note">رنگ‌ها:</span>
        {colors.map((c) => (
          <label key={c.id} className="chk" style={{ border: "1px solid var(--line)", borderRadius: 8, padding: "4px 10px" }}>
            <input type="checkbox" checked={selColors.includes(c.id)} onChange={() => setSelColors((l) => toggle(l, c.id))} />
            <span style={{ width: 14, height: 14, borderRadius: "50%", background: c.hex, border: "1px solid var(--line)", display: "inline-block" }} /> {c.name}
          </label>
        ))}
        {!colors.length && <span className="note">رنگی تعریف نشده (کاتالوگ › رنگ‌ها). بدون رنگ هم می‌شود.</span>}
      </div>
      <div className="row">
        <input className="in ltr" style={{ maxWidth: 120 }} placeholder="موجودی" value={bulk} onChange={(e) => setBulk(toLatinDigits(e.target.value).replace(/\D/g, ""))} />
        <button type="button" className="btn lt sm" onClick={() => bulk && combos.forEach(({ s, c }) => upd(s, c, { stock: parseNonNegInt(bulk, 0) }))}>اعمال برای همه</button>
        <span className="sp" />
        <span className="note">جمع موجودی فعال: {total.toLocaleString("fa-IR")}</span>
      </div>
      <div className="scroll">
        <table className="tbl matrix">
          <thead><tr><th>تنوع</th><th>موجودی</th><th>قیمت جدا (اختیاری)</th><th>کد انبار</th><th>فعال</th></tr></thead>
          <tbody>
            {combos.map(({ s, c }) => {
              const r = row(s, c);
              const col = colors.find((x) => x.id === c);
              return (
                <tr key={key(s, c)} style={{ opacity: r.isActive ? 1 : 0.5 }}>
                  <td>{[s, col?.name].filter(Boolean).join(" · ") || "بدون تنوع"}</td>
                  <td><input className="in ltr" inputMode="numeric" value={r.stock} onChange={(e) => upd(s, c, { stock: parseNonNegInt(e.target.value, 0) })} /></td>
                  <td><input className="in ltr" inputMode="numeric" style={{ width: 130 }} value={r.price ?? ""} placeholder="مثل محصول" onChange={(e) => { const v = toLatinDigits(e.target.value).replace(/\D/g, ""); upd(s, c, { price: v ? Number(v) : null }); }} /></td>
                  <td><input className="in ltr" style={{ width: 120 }} value={r.sku} onChange={(e) => upd(s, c, { sku: e.target.value.slice(0, 60) })} /></td>
                  <td><input type="checkbox" checked={r.isActive} onChange={(e) => upd(s, c, { isActive: e.target.checked })} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** انتخاب محصولات مرتبط («تکمیل استایل»). */
export function PickProducts({ name, all, initial }: { name: string; all: { id: number; name: string }[]; initial: number[] }) {
  const [sel, setSel] = useState<number[]>(initial);
  const [q, setQ] = useState("");
  const list = all.filter((p) => !sel.includes(p.id) && (!q || p.name.includes(q))).slice(0, 8);
  return (
    <div style={{ display: "grid", gap: 8 }}>
      <input type="hidden" name={name} value={sel.join(",")} />
      <div className="row">
        {sel.map((id) => (
          <span key={id} className="pill">{all.find((p) => p.id === id)?.name ?? id} <button type="button" style={{ border: 0, background: "none" }} onClick={() => setSel(sel.filter((x) => x !== id))}>×</button></span>
        ))}
        {!sel.length && <span className="note">چیزی انتخاب نشده؛ خودکار از همان دسته پیشنهاد می‌شود.</span>}
      </div>
      <input className="in" placeholder="جست‌وجوی محصول…" value={q} onChange={(e) => setQ(e.target.value)} />
      {q && (
        <div className="row">
          {list.map((p) => <button type="button" key={p.id} className="btn lt sm" onClick={() => { setSel([...sel, p.id].slice(0, 8)); setQ(""); }}>+ {p.name}</button>)}
        </div>
      )}
    </div>
  );
}

/** جدول اندازهٔ خود لباس برای هر سایز (سانتی‌متر). */
const MCOLS: [string, string][] = [["length", "قد لباس"], ["shoulder", "سرشانه"], ["bust", "دور سینه"], ["waist", "دور کمر"], ["hip", "دور باسن"], ["sleeve", "قد آستین"]];
type MRow = { size: string } & Record<string, number | string | undefined>;
export function Measurements({ sizes, initial }: { sizes: string[]; initial: MRow[] }) {
  const [rows, setRows] = useState<MRow[]>(() => sizes.map((s) => initial.find((r) => r.size === s) ?? { size: s }));
  const out = rows.filter((r) => MCOLS.some(([k]) => Number(r[k]) > 0)).map((r) => Object.fromEntries(Object.entries(r).filter(([k, v]) => k === "size" || Number(v) > 0).map(([k, v]) => [k, k === "size" ? v : Number(v)])));
  return (
    <div className="scroll">
      <input type="hidden" name="measurements" value={JSON.stringify(out)} />
      <table className="tbl matrix">
        <thead><tr><th>سایز</th>{MCOLS.map(([k, l]) => <th key={k}>{l}</th>)}</tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.size}>
              <td>{r.size}</td>
              {MCOLS.map(([k]) => (
                <td key={k}><input className="in ltr" style={{ width: 64 }} inputMode="decimal" value={r[k] ?? ""} onChange={(e) => { const v = toLatinDigits(e.target.value).replace(/[^\d.]/g, ""); setRows((l) => l.map((x, j) => (j === i ? { ...x, [k]: v } : x))); }} /></td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="note">خالی بگذارید تا نمایش داده نشود. ستونی که برای هیچ سایزی پر نشود، نمایش داده نمی‌شود.</p>
    </div>
  );
}
