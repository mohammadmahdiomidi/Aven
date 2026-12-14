import { and, eq, inArray, sql } from "drizzle-orm";
import { PageStage } from "@/components/shop/PageStage";
import { getDb, schema } from "@/lib/db";
import { getSetting } from "@/lib/settings";
import { policies } from "@/lib/policies";
import { Icon } from "@/components/Icons";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getSetting("trust");
  return { title: t.title, description: t.intro.slice(0, 160), alternates: { canonical: "/why-aven" } };
}

export default async function WhyAven() {
  const [t, store, ret, consult] = await Promise.all([getSetting("trust"), getSetting("store"), getSetting("returns"), getSetting("consult")]);
  const showReturns = ret.enabled && (await policies()).published.some(r => r.href === "/pages/returns");
  const db = await getDb();
  const [rv] = await db
    .select({ n: sql<number>`count(*)::int`, avg: sql<number>`coalesce(avg(${schema.reviews.rating}),0)::float` })
    .from(schema.reviews)
    .where(eq(schema.reviews.status, "approved"));
  const [ord] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.orders).where(and(inArray(schema.orders.status, ["delivered"])));
  return (
    <>
    <PageStage title={t.title} kicker="Why Aven" sub={t.intro} />
    <div className="w band trust-pg">
      <div className="trust-grid">
        {t.items.map((it) => (
          <div key={it.title}>
            <Icon name={it.icon} />
            <h3>{it.title}</h3>
            <p>{it.text}</p>
          </div>
        ))}
      </div>
      {(Number(rv.n) > 0 || Number(ord.n) > 10) && (
        <div className="trust-stats">
          {Number(rv.n) > 0 && <div><b>{(Math.round(Number(rv.avg) * 10) / 10).toLocaleString("fa-IR")}</b><span>میانگین امتیاز {Number(rv.n).toLocaleString("fa-IR")} خریدار</span></div>}
          {Number(ord.n) > 10 && <div><b>{Number(ord.n).toLocaleString("fa-IR")}</b><span>سفارش تحویل‌شده</span></div>}
        </div>
      )}
      <div className="btns" style={{ justifyContent: "center", marginTop: 32 }}>
        <a className="btn" href="/shop">دیدن کالکشن</a>
        {consult.enabled && <a className="btn lt" href="/consult">مشاورهٔ تصویری رایگان</a>}
        {showReturns && <a className="btn lt" href="/pages/returns">شرایط بازگشت</a>}
      </div>
      {store.trustHtml && <div className="trust" style={{ textAlign: "center", marginTop: 40 }} dangerouslySetInnerHTML={{ __html: store.trustHtml }} />}
    </div>
    </>
  );
}
