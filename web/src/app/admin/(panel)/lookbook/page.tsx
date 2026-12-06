import { asc } from "drizzle-orm";
import { requireAdmin } from "@/lib/admin";
import { getDb, schema } from "@/lib/db";
import { getMediaMap, imageUrl } from "@/lib/media";
import { Flash, type SP } from "@/components/admin/Flash";

export const metadata = { title: "لوک‌بوک" };

export default async function Looks({ searchParams }: { searchParams: SP }) {
  await requireAdmin("content");
  const db = await getDb();
  const list = await db.select().from(schema.looks).orderBy(asc(schema.looks.sort), asc(schema.looks.id));
  const m = await getMediaMap(list.map((l) => l.images[0]?.mediaId));
  return (
    <>
      <div className="ad-top"><h1>لوک‌بوک</h1><a className="btn" href="/admin/lookbook/new">+ لوک تازه</a></div>
      <p className="note" style={{ marginTop: -8 }}>عکس‌های کالکشن با نقطه روی هر لباس؛ بازدیدکننده روی نقطه می‌زند و مستقیم به محصول می‌رود. صفحه: /lookbook</p>
      <Flash sp={await searchParams} />
      <div className="media-grid">
        {list.map((l) => (
          <a key={l.id} href={`/admin/lookbook/${l.id}`} className="mi" style={{ width: 160, textDecoration: "none" }}>
            {l.images[0] ? <img src={imageUrl(m.get(l.images[0].mediaId), 400)} alt="" style={{ width: 160, height: 200 }} /> : <div style={{ height: 200 }} />}
            <div style={{ padding: "6px 8px", fontSize: 13.5 }}>{l.title} <span className={`pill ${l.status}`}>{l.status === "published" ? "منتشر" : "پیش‌نویس"}</span></div>
          </a>
        ))}
      </div>
      {!list.length && <div className="box note">هنوز لوکی ساخته نشده.</div>}
    </>
  );
}
