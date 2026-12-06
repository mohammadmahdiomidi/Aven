import { asc } from "drizzle-orm";
import { requireAdmin } from "@/lib/admin";
import { getDb, schema } from "@/lib/db";
import { jdate } from "@/lib/format";
import { Flash, type SP } from "@/components/admin/Flash";

export const metadata = { title: "برگه‌ها" };

export default async function Pages({ searchParams }: { searchParams: SP }) {
  await requireAdmin("content");
  const db = await getDb();
  const list = await db.select().from(schema.pages).orderBy(asc(schema.pages.id));
  return (
    <>
      <div className="ad-top"><h1>برگه‌ها</h1><a className="btn" href="/admin/pages/new">+ برگهٔ تازه</a></div>
      <p className="note" style={{ marginTop: -8 }}>درباره، ارسال و بازگشت، قوانین، حریم خصوصی و… . نشانی هر برگه: /pages/نامک — برای نمایش در منو از «محتوا › منوها» اضافه‌اش کنید.</p>
      <Flash sp={await searchParams} />
      <div className="box scroll">
        <table className="tbl">
          <thead><tr><th>عنوان</th><th>نشانی</th><th>وضعیت</th><th>ویرایش</th></tr></thead>
          <tbody>
            {list.map((p) => (
              <tr key={p.id}>
                <td><a href={`/admin/pages/${p.id}`}><b>{p.title}</b></a></td>
                <td className="ltr"><a href={`/pages/${p.slug}`} target="_blank" rel="noopener">/pages/{p.slug}</a></td>
                <td><span className={`pill ${p.status}`}>{p.status === "published" ? "منتشرشده" : "پیش‌نویس"}</span></td>
                <td>{jdate(p.updatedAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
