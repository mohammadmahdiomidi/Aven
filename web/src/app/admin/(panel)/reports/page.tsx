import { requireAdmin } from "@/lib/admin";
import { fa, toman } from "@/lib/format";
import { range, salesReport, TABLES } from "@/lib/reports";
import type { SP } from "@/components/admin/Flash";

export const metadata = { title: "گزارش‌ها" };

export default async function Reports({ searchParams }: { searchParams: SP }) {
  await requireAdmin("orders");
  const sp = await searchParams;
  const r = range(sp.from, sp.to);
  const rep = await salesReport(r.start, r.end);
  const qs = `from=${encodeURIComponent(r.from)}&to=${encodeURIComponent(r.to)}`;
  const T = ({ t }: { t: keyof typeof TABLES }) => {
    const rows = rep[t];
    const max = Math.max(1, ...rows.map((x) => x.revenue));
    return (
      <div className="box scroll">
        <div className="row" style={{ marginBottom: 8 }}><h2 style={{ margin: 0 }}>{TABLES[t]}</h2><span className="sp" /><a className="note" href={`/api/admin/reports?t=${t}&${qs}`}>دانلود CSV</a></div>
        <table className="tbl">
          <thead><tr><th></th><th className="num">{t === "products" || t === "sizes" || t === "colors" ? "تعداد" : "سفارش"}</th><th className="num">مبلغ</th><th style={{ width: "30%" }}></th></tr></thead>
          <tbody>
            {rows.slice(0, t === "days" ? 60 : 15).map((x) => (
              <tr key={x.k}>
                <td>{x.k}</td>
                <td className="num">{fa(x.units)}</td>
                <td className="num">{toman(x.revenue)}</td>
                <td><div style={{ height: 8, width: `${(x.revenue / max) * 100}%`, background: "var(--an)", borderRadius: 4 }} /></td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={4} className="note">داده‌ای نیست.</td></tr>}
          </tbody>
        </table>
      </div>
    );
  };
  const s = rep.sum;
  return (
    <>
      <div className="ad-top"><h1>گزارش‌ها</h1></div>
      <form className="row" style={{ marginBottom: 14 }}>
        <label className="f">از (شمسی)<input className="in ltr" name="from" defaultValue={r.from} style={{ maxWidth: 140 }} /></label>
        <label className="f">تا<input className="in ltr" name="to" defaultValue={r.to} style={{ maxWidth: 140 }} /></label>
        <button className="btn lt" style={{ alignSelf: "end" }}>نمایش</button>
        <a className="btn lt" style={{ alignSelf: "end" }} href={`/api/admin/accounting?${qs}`}>خروجی برای حسابدار (اکسل)</a>
      </form>
      <div className="kpis">
        <div className="kpi"><span>فروش (پرداخت‌شده)</span><b>{toman(s.revenue)}</b><span>{fa(s.orders)} سفارش، {fa(s.customers)} مشتری</span></div>
        <div className="kpi"><span>میانگین سفارش</span><b>{toman(s.orders ? s.revenue / s.orders : 0)}</b></div>
        <div className="kpi"><span>تخفیف داده‌شده</span><b>{toman(s.discount)}</b></div>
        <div className="kpi"><span>پرداخت با کارت هدیه</span><b>{toman(s.gift)}</b></div>
        <div className="kpi"><span>مالیات بر ارزش افزوده (داخل مبلغ)</span><b>{toman(s.vat)}</b></div>
        <div className="kpi"><span>مرجوعی/تعویض</span><b>{fa(rep.returns.n)}</b><span>بازپرداخت {toman(rep.returns.refund)}</span></div>
      </div>
      <div className="cols">
        <div><T t="products" /><T t="days" /></div>
        <div><T t="sources" /><T t="channels" /><T t="sizes" /><T t="colors" /><T t="provinces" /><T t="coupons" /></div>
      </div>
    </>
  );
}
