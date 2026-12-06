import { eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { getMediaMap, imageUrl } from "@/lib/media";
import { ReviewForm } from "./form";

export const dynamic = "force-dynamic";
export const metadata = { title: "نظر شما", robots: { index: false } };

export default async function ReviewPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const db = await getDb();
  const o = await db.query.orders.findFirst({ where: eq(schema.orders.reviewToken, token.slice(0, 40)) });
  if (!o) {
    return (
      <div className="w band" style={{ textAlign: "center" }}>
        <h1 className="page-title">لینک نامعتبر است</h1>
        <a className="btn" href="/shop">دیدن کالکشن</a>
      </div>
    );
  }
  const items = await db.query.orderItems.findMany({ where: eq(schema.orderItems.orderId, o.id) });
  const done = new Set((await db.query.reviews.findMany({ where: eq(schema.reviews.orderId, o.id) })).map((r) => r.productId));
  const prods = await db.query.products.findMany({ where: (p, { inArray }) => inArray(p.id, items.map((i) => i.productId ?? 0)) });
  const media = await getMediaMap(prods.map((p) => p.images[0]));
  const seen = new Set<number>();
  const list = items
    .filter((i) => i.productId && !seen.has(i.productId) && seen.add(i.productId))
    .map((i) => {
      const p = prods.find((x) => x.id === i.productId);
      return { productId: i.productId!, name: i.name, size: i.size, image: imageUrl(media.get(p?.images[0] ?? 0), 400) || i.image, done: done.has(i.productId!) };
    });
  return (
    <div className="w band" style={{ maxWidth: 760 }}>
      <h1 className="page-title">نظر شما دربارهٔ خریدتان</h1>
      <p className="muted">سفارش <span className="ltr">{o.number}</span>. نظر شما پس از بررسی در صفحهٔ محصول نمایش داده می‌شود و به دیگران در انتخاب سایز کمک می‌کند.</p>
      {list.map((it) => <ReviewForm key={it.productId} token={token} item={it} defaultName={o.name.split(" ")[0] ?? ""} />)}
    </div>
  );
}
