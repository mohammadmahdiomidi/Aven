import { desc, gt } from "drizzle-orm";
import { requireAdmin } from "@/lib/admin";
import { getDb, schema } from "@/lib/db";
import { fa, jdate } from "@/lib/format";

export const metadata = { title: "جست‌وجوها" };

export default async function Searches() {
  await requireAdmin("marketing");
  const db = await getDb();
  const zero = await db.select().from(schema.searchLog).where(gt(schema.searchLog.zero, 0)).orderBy(desc(schema.searchLog.zero)).limit(50);
  const top = await db.select().from(schema.searchLog).orderBy(desc(schema.searchLog.count)).limit(50);
  const T = ({ rows, z }: { rows: typeof top; z?: boolean }) => (
    <table className="tbl">
      <thead><tr><th>عبارت</th><th className="num">{z ? "بی‌نتیجه" : "دفعات"}</th><th>آخرین بار</th></tr></thead>
      <tbody>
        {rows.map((r) => <tr key={r.q}><td><a href={`/shop?q=${encodeURIComponent(r.q)}`} target="_blank" rel="noopener">{r.q}</a></td><td className="num">{fa(z ? r.zero : r.count)}</td><td>{jdate(r.lastAt)}</td></tr>)}
        {!rows.length && <tr><td colSpan={3} className="note">هنوز چیزی ثبت نشده.</td></tr>}
      </tbody>
    </table>
  );
  return (
    <>
      <div className="ad-top"><h1>جست‌وجوهای مشتری‌ها</h1></div>
      <p className="note" style={{ marginTop: -8 }}>مشتری‌ها دنبال چه هستند. «بی‌نتیجه» یعنی چیزی که خواستند و نداشتید — ایدهٔ محصول بعدی یا کلمه‌ای که باید در نام/توضیح محصول بیاید.</p>
      <div className="cols">
        <div className="box scroll"><h2>بی‌نتیجه</h2><T rows={zero} z /></div>
        <div className="box scroll"><h2>پرتکرار</h2><T rows={top} /></div>
      </div>
    </>
  );
}
