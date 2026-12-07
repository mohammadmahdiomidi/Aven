import { desc } from "drizzle-orm";
import { requireAdmin } from "@/lib/admin";
import { getDb, schema } from "@/lib/db";
import { jdate } from "@/lib/format";
import { Flash, type SP } from "@/components/admin/Flash";

export const metadata = { title: "ژورنال" };

export default async function Journal({ searchParams }: { searchParams: SP }) {
  await requireAdmin("content");
  const db = await getDb();
  const list = await db.select().from(schema.posts).orderBy(desc(schema.posts.createdAt));
  return (
    <>
      <div className="ad-top"><h1>ژورنال</h1><a className="btn" href="/admin/journal/new">+ مقالهٔ تازه</a></div>
      <p className="note" style={{ marginTop: -8 }}>مقاله‌های استایل و راهنما (/journal) — بهترین راه دیده شدن در گوگل. زیر هر مقاله می‌توانید محصولات مرتبط را نشان دهید.</p>
      <Flash sp={await searchParams} />
      <div className="box scroll">
        <table className="tbl">
          <thead><tr><th>عنوان</th><th>وضعیت</th><th>انتشار</th></tr></thead>
          <tbody>
            {list.map((p) => (
              <tr key={p.id}>
                <td><a href={`/admin/journal/${p.id}`}><b>{p.title}</b></a><div className="note ltr">/journal/{p.slug}</div></td>
                <td><span className={`pill ${p.status}`}>{p.status === "published" ? "منتشرشده" : "پیش‌نویس"}</span></td>
                <td>{jdate(p.publishedAt)}</td>
              </tr>
            ))}
            {!list.length && <tr><td colSpan={3} className="note">هنوز مقاله‌ای نیست.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
