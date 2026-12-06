import { desc, eq, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { adminFor, requireAdmin } from "@/lib/admin";
import { getDb, schema } from "@/lib/db";
import { fa, jdatetime } from "@/lib/format";
import { str } from "@/lib/form";
import { getMediaMap, imageUrl } from "@/lib/media";
import { FIT } from "@/lib/reviews";
import { Flash, type SP } from "@/components/admin/Flash";
import { Confirm } from "@/components/admin/Confirm";

export const metadata = { title: "نظرها" };
const ST: Record<string, string> = { pending: "در انتظار", approved: "منتشرشده", rejected: "ردشده" };

async function act(id: number, fd: FormData) {
  "use server";
  await adminFor("marketing");
  const db = await getDb();
  const op = str(fd, "op");
  const back = str(fd, "back") || "/admin/reviews";
  if (op === "delete") await db.delete(schema.reviews).where(eq(schema.reviews.id, id));
  else {
    const status = op === "approve" ? "approved" : op === "reject" ? "rejected" : undefined;
    await db.update(schema.reviews).set({ reply: str(fd, "reply", 1000), ...(status ? { status } : {}) }).where(eq(schema.reviews.id, id));
  }
  redirect(`${back}${back.includes("?") ? "&" : "?"}ok=1`);
}

export default async function Reviews({ searchParams }: { searchParams: SP }) {
  await requireAdmin("marketing");
  const sp = await searchParams;
  const status = sp.status && sp.status in ST ? sp.status : "pending";
  const db = await getDb();
  const rows = await db
    .select({ r: schema.reviews, product: schema.products.name, slug: schema.products.slug, order: schema.orders.number, orderId: schema.orders.id })
    .from(schema.reviews)
    .innerJoin(schema.products, eq(schema.reviews.productId, schema.products.id))
    .leftJoin(schema.orders, eq(schema.reviews.orderId, schema.orders.id))
    .where(eq(schema.reviews.status, status))
    .orderBy(desc(schema.reviews.createdAt))
    .limit(100);
  const counts = await db.select({ s: schema.reviews.status, n: sql<number>`count(*)::int` }).from(schema.reviews).groupBy(schema.reviews.status);
  const media = await getMediaMap(rows.flatMap((x) => x.r.images));
  return (
    <>
      <div className="ad-top"><h1>نظرها</h1></div>
      <p className="note" style={{ marginTop: -8 }}>فقط خریداران واقعی (از لینک پیامک یا حساب کاربری) می‌توانند نظر بدهند. نظر پس از «انتشار» در صفحهٔ محصول دیده می‌شود.</p>
      <Flash sp={sp} />
      <div className="tabs">
        {Object.entries(ST).map(([k, v]) => (
          <a key={k} href={`/admin/reviews?status=${k}`} aria-current={status === k ? "page" : undefined}>{v} <span className="note">{fa(counts.find((c) => c.s === k)?.n ?? 0)}</span></a>
        ))}
      </div>
      {rows.map(({ r, product, slug, order, orderId }) => (
        <form key={r.id} className="box" action={act.bind(null, r.id)} style={{ display: "grid", gap: 10 }}>
          <input type="hidden" name="back" value={`/admin/reviews?status=${status}`} />
          <div className="row">
            <b style={{ color: "var(--an)", letterSpacing: 2 }}>{"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}</b>
            <b>{r.name}</b>
            <a href={`/p/${slug}#reviews`} target="_blank" rel="noopener">{product}</a>
            {order && <a className="note" href={`/admin/orders/${orderId}`}>{order}</a>}
            <span className="note">{jdatetime(r.createdAt)}{r.size && ` · سایز ${r.size}`}{r.fit && ` · ${FIT[r.fit]}`}</span>
          </div>
          {r.text && <p style={{ margin: 0, whiteSpace: "pre-line" }}>{r.text}</p>}
          {r.images.length > 0 && (
            <div className="media-grid">{r.images.map((i) => <a key={i} href={imageUrl(media.get(i), 1600)} target="_blank" rel="noopener" className="mi"><img src={imageUrl(media.get(i), 400)} alt="" /></a>)}</div>
          )}
          <label className="f">پاسخ Aven (اختیاری، زیر نظر نمایش داده می‌شود)<textarea className="in" name="reply" defaultValue={r.reply} rows={2} /></label>
          <div className="row">
            {r.status !== "approved" && <button className="btn sm" name="op" value="approve">انتشار</button>}
            {r.status !== "rejected" && <button className="btn lt sm" name="op" value="reject">رد</button>}
            <button className="btn lt sm" name="op" value="save">ذخیرهٔ پاسخ</button>
            <span className="sp" />
            <Confirm text="این نظر حذف شود؟" label="حذف" name="op" value="delete" />
          </div>
        </form>
      ))}
      {!rows.length && <div className="box note">نظری در این بخش نیست.</div>}
    </>
  );
}
