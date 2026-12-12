"use client";
/**
 * فرم عمومی تنظیمات پنل. هر بخش تنظیمات فقط فهرست فیلدها را تعریف می‌کند (src/app/admin/(panel)/settings/fields.ts).
 * انواع فیلد: text, textarea, number, bool, select, media (عکس/فیلم), links (منو), services, tiers, sizeTable, csv, code.
 */
import { useState } from "react";
import { parseNonNegInt, toLatinDigits } from "@/lib/format";
import { MediaMulti, MediaSingle, type MediaItem } from "./Media";

export type Field =
  | { k: string; label: string; type: "text" | "textarea" | "number" | "bool" | "csv" | "code" | "password"; hint?: string; ltr?: boolean }
  | { k: string; label: string; type: "select"; options: [string, string][]; hint?: string }
  | { k: string; label: string; type: "media"; accept: string; hint?: string }
  | { k: string; label: string; type: "gallery"; hint?: string }
  | { k: string; label: string; type: "links" | "services" | "tiers" | "sizeTable"; hint?: string }
  | { k: string; label: string; type: "heading"; hint?: string };

type V = Record<string, unknown>;
const get = (o: V, path: string) => path.split(".").reduce<unknown>((a, k) => (a as V | undefined)?.[k], o);
function set(o: V, path: string, val: unknown): V {
  const [h, ...rest] = path.split(".");
  return { ...o, [h]: rest.length ? set((o[h] as V) ?? {}, rest.join("."), val) : val };
}

export function SettingsForm({ fields, value, media, galleries = {}, save }: { fields: Field[]; value: V; media: Record<string, MediaItem | null>; galleries?: Record<string, MediaItem[]>; save: (json: string) => Promise<{ ok: boolean; message: string }> }) {
  const [v, setV] = useState<V>(value);
  const [msg, setMsg] = useState<{ ok: boolean; message: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const up = (k: string, val: unknown) => setV((o) => set(o, k, val));

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        // فیلدهای رسانه مقدارشان را در input مخفی دارند
        let data = v;
        const fd = new FormData(e.currentTarget);
        fields.filter((f) => f.type === "media").forEach((f) => {
          const id = Number(fd.get(f.k));
          data = set(data, f.k, id > 0 ? id : null);
        });
        fields.filter((f) => f.type === "gallery").forEach((f) => {
          const ids = String(fd.get(f.k) || "").split(",").map(Number).filter((x) => x > 0);
          data = set(data, f.k, ids);
        });
        setMsg(await save(JSON.stringify(data)));
        setBusy(false);
      }}
    >
      {msg && <div className={`msg ${msg.ok ? "ok" : "err"}`}>{msg.message}</div>}
      <div className="box" style={{ display: "grid", gap: 16 }}>
        {fields.map((f) => {
          const val = get(v, f.k);
          if (f.type === "heading") return <h2 key={f.label} style={{ margin: "10px 0 0" }}>{f.label}</h2>;
          const hint = f.hint ? <span className="h">{f.hint}</span> : null;
          switch (f.type) {
            case "bool":
              return (
                <label key={f.k} className="chk"><input type="checkbox" checked={!!val} onChange={(e) => up(f.k, e.target.checked)} /> {f.label}{hint && <span className="note"> — {f.hint}</span>}</label>
              );
            case "textarea":
            case "code":
              return <label key={f.k} className="f">{f.label}<textarea className={`in${f.type === "code" ? " ltr" : ""}`} value={String(val ?? "")} onChange={(e) => up(f.k, e.target.value)} rows={f.type === "code" ? 4 : 3} />{hint}</label>;
            case "number":
              return <label key={f.k} className="f">{f.label}<input className="in ltr" inputMode="numeric" value={String(val ?? 0)} onChange={(e) => up(f.k, Number(toLatinDigits(e.target.value).replace(/[^\d.-]/g, "")) || 0)} />{hint}</label>;
            case "csv":
              return <Csv key={f.k} label={f.label} hint={hint} ltr={"ltr" in f && !!f.ltr} value={(val as string[] | undefined) ?? []} onChange={(v) => up(f.k, v)} />;
            case "select":
              return (
                <label key={f.k} className="f">{f.label}
                  <select className="in" value={String(val ?? "")} onChange={(e) => up(f.k, e.target.value)}>{f.options.map(([o, l]) => <option key={o} value={o}>{l}</option>)}</select>
                  {hint}
                </label>
              );
            case "media":
              return <div key={f.k} className="f" style={{ display: "grid", gap: 4 }}><span className="note">{f.label}</span><MediaSingle name={f.k} initial={media[f.k] ?? null} accept={f.accept} label="انتخاب فایل" />{hint}</div>;
            case "gallery":
              return <div key={f.k} className="f" style={{ display: "grid", gap: 4 }}><span className="note">{f.label}</span><MediaMulti name={f.k} initial={galleries[f.k] ?? []} />{hint}</div>;
            case "links":
              return <Links key={f.k} label={f.label} hint={f.hint} rows={(val as { label: string; href: string }[]) ?? []} onChange={(r) => up(f.k, r)} />;
            case "services":
              return <Services key={f.k} label={f.label} rows={(val as { icon: string; title: string; text: string }[]) ?? []} onChange={(r) => up(f.k, r)} />;
            case "tiers":
              return <Tiers key={f.k} rows={(val as Tier[]) ?? []} onChange={(r) => up(f.k, r)} />;
            case "sizeTable":
              return <SizeTable key={f.k} rows={(val as Row[]) ?? []} onChange={(r) => up(f.k, r)} />;
            default:
              return <label key={f.k} className="f">{f.label}<input className={`in${f.type === "password" || ("ltr" in f && f.ltr) ? " ltr" : ""}`} type={f.type === "password" ? "password" : "text"} autoComplete="off" value={String(val ?? "")} onChange={(e) => up(f.k, e.target.value)} />{hint}</label>;
          }
        })}
      </div>
      <div className="sticky-save"><button className="btn" type="submit" disabled={busy}>{busy ? "در حال ذخیره…" : "ذخیرهٔ تغییرات"}</button></div>
    </form>
  );
}

function Links({ label, hint, rows, onChange }: { label: string; hint?: string; rows: { label: string; href: string }[]; onChange: (r: { label: string; href: string }[]) => void }) {
  return (
    <div>
      <b style={{ fontWeight: 600 }}>{label}</b>
      {hint && <p className="note" style={{ margin: "2px 0 8px" }}>{hint}</p>}
      {rows.map((r, i) => (
        <div className="list-row" key={i}>
          <input className="in" placeholder="عنوان" value={r.label} onChange={(e) => onChange(rows.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} />
          <input className="in ltr" placeholder="/c/party" value={r.href} onChange={(e) => onChange(rows.map((x, j) => (j === i ? { ...x, href: e.target.value } : x)))} />
          <div className="row">
            <button type="button" className="btn sm lt" onClick={() => i > 0 && onChange(rows.map((x, j) => (j === i - 1 ? rows[i] : j === i ? rows[i - 1] : x)))}>↑</button>
            <button type="button" className="btn sm bad" onClick={() => onChange(rows.filter((_, j) => j !== i))}>حذف</button>
          </div>
        </div>
      ))}
      <button type="button" className="btn sm lt" onClick={() => onChange([...rows, { label: "", href: "" }])}>+ افزودن</button>
    </div>
  );
}

const ICONS: [string, string][] = [["truck", "ارسال"], ["return", "بازگشت"], ["ruler", "سایز"], ["card", "پرداخت"], ["gift", "هدیه"], ["heart", "قلب"]];
function Services({ label, rows, onChange }: { label: string; rows: { icon: string; title: string; text: string }[]; onChange: (r: { icon: string; title: string; text: string }[]) => void }) {
  return (
    <div>
      <b style={{ fontWeight: 600 }}>{label}</b>
      {rows.map((r, i) => (
        <div className="g4" key={i} style={{ marginTop: 8, gridTemplateColumns: "120px 1fr 2fr auto" }}>
          <select className="in" value={r.icon} onChange={(e) => onChange(rows.map((x, j) => (j === i ? { ...x, icon: e.target.value } : x)))}>{ICONS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
          <input className="in" value={r.title} placeholder="عنوان" onChange={(e) => onChange(rows.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))} />
          <input className="in" value={r.text} placeholder="توضیح" onChange={(e) => onChange(rows.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)))} />
          <button type="button" className="btn sm bad" onClick={() => onChange(rows.filter((_, j) => j !== i))}>حذف</button>
        </div>
      ))}
      <button type="button" className="btn sm lt" style={{ marginTop: 8 }} onClick={() => onChange([...rows, { icon: "truck", title: "", text: "" }])}>+ افزودن</button>
    </div>
  );
}

type Tier = { key: string; name: string; nameEn: string; min: number; benefits: string[] };
function Tiers({ rows, onChange }: { rows: Tier[]; onChange: (r: Tier[]) => void }) {
  return (
    <div style={{ display: "grid", gap: 10 }}>
      {rows.map((t, i) => (
        <div key={i} className="box" style={{ margin: 0, background: "#FBFAF7" }}>
          <div className="g3">
            <label className="f">نام سطح<input className="in" value={t.name} onChange={(e) => onChange(rows.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} /></label>
            <label className="f">نام انگلیسی<input className="in ltr" value={t.nameEn} onChange={(e) => onChange(rows.map((x, j) => (j === i ? { ...x, nameEn: e.target.value } : x)))} /></label>
            <label className="f">حداقل خرید ۱۲ ماه (تومان)<input className="in ltr" inputMode="numeric" value={t.min} onChange={(e) => onChange(rows.map((x, j) => (j === i ? { ...x, min: parseNonNegInt(e.target.value, 0) } : x)))} /></label>
          </div>
          <label className="f" style={{ marginTop: 8 }}>مزایا (هر خط یکی)<textarea className="in" value={t.benefits.join("\n")} onChange={(e) => onChange(rows.map((x, j) => (j === i ? { ...x, benefits: e.target.value.split("\n").filter((s) => s.trim()) } : x)))} /></label>
        </div>
      ))}
    </div>
  );
}

type Row = { size: string; b: [number, number]; w: [number, number]; hp: [number, number] };
function SizeTable({ rows, onChange }: { rows: Row[]; onChange: (r: Row[]) => void }) {
  const n = (s: string) => parseNonNegInt(s, 0);
  const cell = (i: number, k: "b" | "w" | "hp", idx: 0 | 1) => (
    <input className="in ltr" style={{ width: 64 }} value={rows[i][k][idx]} onChange={(e) => onChange(rows.map((x, j) => (j === i ? { ...x, [k]: (idx === 0 ? [n(e.target.value), x[k][1]] : [x[k][0], n(e.target.value)]) as [number, number] } : x)))} />
  );
  return (
    <div className="scroll">
      <b style={{ fontWeight: 600 }}>جدول سایز (سانتی‌متر؛ از–تا)</b>
      <table className="tbl" style={{ marginTop: 6 }}>
        <thead><tr><th>سایز</th><th>دور سینه</th><th>دور کمر</th><th>دور باسن</th><th></th></tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              <td><input className="in ltr" style={{ width: 64 }} value={r.size} onChange={(e) => onChange(rows.map((x, j) => (j === i ? { ...x, size: e.target.value } : x)))} /></td>
              <td><div className="row">{cell(i, "b", 0)}{cell(i, "b", 1)}</div></td>
              <td><div className="row">{cell(i, "w", 0)}{cell(i, "w", 1)}</div></td>
              <td><div className="row">{cell(i, "hp", 0)}{cell(i, "hp", 1)}</div></td>
              <td><button type="button" className="btn sm bad" onClick={() => onChange(rows.filter((_, j) => j !== i))}>حذف</button></td>
            </tr>
          ))}
        </tbody>
      </table>
      <button type="button" className="btn sm lt" onClick={() => onChange([...rows, { size: "", b: [0, 0], w: [0, 0], hp: [0, 0] }])}>+ افزودن سایز</button>
    </div>
  );
}

/** فهرست با کاما؛ متن خام نگه داشته می‌شود تا تایپ «،» یا «,» ممکن باشد. */
function Csv({ label, hint, ltr, value, onChange }: { label: string; hint: React.ReactNode; ltr: boolean; value: (string | number)[]; onChange: (v: string[]) => void }) {
  const [raw, setRaw] = useState(value.join("، "));
  return (
    <label className="f">{label}
      <input className={`in${ltr ? " ltr" : ""}`} value={raw} onChange={(e) => { setRaw(e.target.value); onChange(e.target.value.split(/[,،]/).map((x) => x.trim()).filter(Boolean)); }} />
      {hint}
    </label>
  );
}
