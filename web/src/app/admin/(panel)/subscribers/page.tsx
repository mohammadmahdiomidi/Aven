import { desc, sql } from "drizzle-orm";
import { requireAdmin } from "@/lib/admin";
import { getDb, schema } from "@/lib/db";
import { jdate } from "@/lib/format";

export const metadata = { title: "خبرنامه" };

export default async function Subscribers() {
  await requireAdmin("marketing");
  const db = await getDb();
  const total = await db.select({ n: sql<number>`count(*)::int` }).from(schema.subscribers);
  const rows = await db.select().from(schema.subscribers).orderBy(desc(schema.subscribers.id)).limit(200);
  return (
    <>
      <div className="ad-top"><h1>خبرنامه <span className="note">{Number(total[0].n).toLocaleString("fa-IR")} نفر</span></h1><a className="btn lt" href="/api/admin/subscribers">دریافت فایل CSV (اکسل)</a></div>
      <div className="box scroll">
        <table className="tbl">
          <thead><tr><th>موبایل / ایمیل</th><th>تاریخ</th></tr></thead>
          <tbody>
            {rows.map((r) => <tr key={r.id}><td className="ltr">{r.contact}</td><td>{jdate(r.createdAt)}</td></tr>)}
            {!rows.length && <tr><td colSpan={2} className="note">هنوز کسی عضو نشده.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
