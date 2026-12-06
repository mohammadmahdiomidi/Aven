import { getCustomer } from "@/lib/auth";
import { recommendSize } from "@/lib/catalog";
import { fa } from "@/lib/format";
import { getSetting } from "@/lib/settings";
import { AccountShell } from "../shell";
import { saveSizes } from "../actions";

export const dynamic = "force-dynamic";

export default async function Sizes() {
  const c = await getCustomer();
  const shop = await getSetting("shop");
  const m = c?.sizes ?? {};
  const rec = recommendSize(shop.sizeTable, m);
  const fields: [keyof typeof m, string][] = [["h", "قد"], ["b", "دور سینه"], ["w", "دور کمر"], ["hp", "دور باسن"]];
  return (
    <AccountShell path="/account/sizes" title="اندازه‌های من">
      <p className="note">اندازه‌ها را یک بار وارد کنید تا در صفحهٔ هر لباس سایز مناسب را پیشنهاد کنیم. به سانتی‌متر.</p>
      <form action={saveSizes} style={{ maxWidth: 560 }}>
        <div className="fgrid">
          {fields.map(([k, l]) => (
            <label key={k} className="f">{l}<input className="field" name={k} inputMode="decimal" defaultValue={m[k] ?? ""} /></label>
          ))}
        </div>
        <div className="panel" style={{ margin: "16px 0", background: "var(--tile)" }}>سایز پیشنهادی شما: <b style={{ fontSize: 20 }}>{rec || "—"}</b></div>
        <button className="btn" type="submit">ذخیره</button>
      </form>
      <details className="acc-list" style={{ maxWidth: 560, marginTop: 28 }}>
        <summary>جدول سایز</summary>
        <div className="body">
          <table className="table">
            <thead><tr><th>سایز</th><th className="num">سینه</th><th className="num">کمر</th><th className="num">باسن</th></tr></thead>
            <tbody>{shop.sizeTable.map((r) => <tr key={r.size}><td>{r.size}</td><td className="num">{fa(r.b[0])}–{fa(r.b[1])}</td><td className="num">{fa(r.w[0])}–{fa(r.w[1])}</td><td className="num">{fa(r.hp[0])}–{fa(r.hp[1])}</td></tr>)}</tbody>
          </table>
        </div>
      </details>
    </AccountShell>
  );
}
