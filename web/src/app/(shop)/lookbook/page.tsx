import { asc, eq } from "drizzle-orm";
import { PageStage } from "@/components/shop/PageStage";
import { getDb, schema } from "@/lib/db";
import { getMediaMap, imageUrl, srcSet } from "@/lib/media";

export const dynamic = "force-dynamic";
export const metadata = { title: "لوک‌بوک", description: "کالکشن‌های Aven در قاب؛ هر لباس را مستقیم از عکس بخرید.", alternates: { canonical: "/lookbook" } };

export default async function Lookbook() {
  const db = await getDb();
  const looks = await db.select().from(schema.looks).where(eq(schema.looks.status, "published")).orderBy(asc(schema.looks.sort), asc(schema.looks.id));
  const m = await getMediaMap(looks.map((l) => l.images[0]?.mediaId));
  return (
    <>
    <PageStage title="لوک‌بوک" kicker="Lookbook" sub="داستان هر کالکشن، در قاب" />
    <div className="w band">
      <div className="looks">
        {looks.map((l) => {
          const c = m.get(l.images[0]?.mediaId ?? 0);
          return (
            <a key={l.id} className="look-card" href={`/lookbook/${l.slug}`}>
              <div className="fig">{c && <img src={imageUrl(c, 1200)} srcSet={srcSet(c)} sizes="(max-width: 700px) 100vw, 50vw" alt={l.title} loading="lazy" />}</div>
              {l.subtitle && <span className="en">{l.subtitle}</span>}
              <h2>{l.title}</h2>
            </a>
          );
        })}
      </div>
      {!looks.length && <p className="empty">لوک‌بوک کالکشن به‌زودی.</p>}
    </div>
    </>
  );
}
