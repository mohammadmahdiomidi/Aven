import { desc, eq } from "drizzle-orm";
import { PageStage } from "@/components/shop/PageStage";
import { getDb, schema } from "@/lib/db";
import { jdate } from "@/lib/format";
import { getMediaMap, imageUrl, srcSet } from "@/lib/media";

export const dynamic = "force-dynamic";
export const metadata = { title: "ژورنال", description: "راهنمای استایل، نگهداری لباس و داستان کالکشن‌های Aven.", alternates: { canonical: "/journal" } };

export default async function Journal() {
  const db = await getDb();
  const list = await db.select().from(schema.posts).where(eq(schema.posts.status, "published")).orderBy(desc(schema.posts.publishedAt));
  const m = await getMediaMap(list.map((p) => p.coverId));
  return (
    <>
    <PageStage title="ژورنال" kicker="Journal" sub="یادداشت‌هایی دربارهٔ پارچه، دوخت و استایل" />
    <div className="w band">
      <div className="journal">
        {list.map((p) => {
          const c = p.coverId ? m.get(p.coverId) : undefined;
          return (
            <a key={p.id} className="post-card" href={`/journal/${p.slug}`}>
              <div className="fig">{c && <img src={imageUrl(c, 800)} srcSet={srcSet(c)} sizes="(max-width: 700px) 100vw, 33vw" alt="" loading="lazy" />}</div>
              <small>{jdate(p.publishedAt)}</small>
              <h2>{p.title}</h2>
              {p.excerpt && <p>{p.excerpt}</p>}
            </a>
          );
        })}
      </div>
      {!list.length && <p className="empty">به‌زودی.</p>}
    </div>
    </>
  );
}
