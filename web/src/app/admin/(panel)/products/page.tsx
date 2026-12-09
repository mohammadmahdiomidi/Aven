import { and, asc, desc, eq, ilike, sql } from "drizzle-orm";
import { requireAdmin } from "@/lib/admin";
import { getDb, schema } from "@/lib/db";
import { fa, toman } from "@/lib/format";
import { getMediaMap, imageUrl } from "@/lib/media";
import { Flash, type SP } from "@/components/admin/Flash";
import { addSamples } from "./actions";

export const metadata = { title: "محصولات" };
const ST: Record<string, string> = { active: "فعال", draft: "پیش‌نویس", archived: "بایگانی" };

export default async function Products({ searchParams }: { searchParams: SP }) {
  await requireAdmin("catalog");
  const sp = await searchParams;
  const db = await getDb();
  const where = [];
  if (sp.status && sp.status in ST) where.push(eq(schema.products.status, sp.status));
  if (sp.cat) where.push(eq(schema.products.categoryId, Number(sp.cat)));
  if (sp.q) where.push(ilike(schema.products.name, `%${sp.q.trim()}%`));
  const rows = await db
    .select({
      p: schema.products,
      stock: sql<number>`(select coalesce(sum(v.stock),0)::int from ${schema.variants} v where v.product_id = "products"."id" and v.is_active)`,
      sold: sql<number>`(select coalesce(sum(i.qty),0)::int from ${schema.orderItems} i join ${schema.orders} o on o.id = i.order_id where i.product_id = "products"."id" and o.status in ('paid','processing','shipped','delivered'))`,
    })
    .from(schema.products)
    .where(where.length ? and(...where) : undefined)
    .orderBy(asc(schema.products.sort), desc(schema.products.createdAt))
    .limit(500);
  const cats = await db.query.categories.findMany({ orderBy: [asc(schema.categories.sort)] });
  const media = await getMediaMap(rows.map((r) => r.p.images[0]));
  return (
    <>
      <div className="ad-top"><h1>محصولات</h1><div className="row"><form action={addSamples}><button className="btn lt" type="submit">افزودن محصولات نمونه</button></form><a className="btn" href="/admin/products/new">+ محصول تازه</a></div></div>
      <Flash sp={sp} />
      <form className="row" style={{ marginBottom: 12 }}>
        <input className="in" name="q" defaultValue={sp.q} placeholder="نام محصول" style={{ maxWidth: 260 }} />
        <select className="in" name="cat" defaultValue={sp.cat || ""} style={{ maxWidth: 180 }}>
          <option value="">همهٔ دسته‌ها</option>
          {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select className="in" name="status" defaultValue={sp.status || ""} style={{ maxWidth: 160 }}>
          <option value="">همهٔ وضعیت‌ها</option>
          {Object.entries(ST).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <button className="btn lt">نمایش</button>
      </form>
      <div className="box scroll">
        <table className="tbl">
          <thead><tr><th></th><th>نام</th><th>دسته</th><th>وضعیت</th><th className="num">قیمت</th><th className="num">موجودی</th><th className="num">فروش</th></tr></thead>
          <tbody>
            {rows.map(({ p, stock, sold }) => (
              <tr key={p.id}>
                <td style={{ width: 56 }}>{p.images[0] ? <img src={imageUrl(media.get(p.images[0]), 400)} alt="" /> : <span className="note">بی‌عکس</span>}</td>
                <td><a href={`/admin/products/${p.id}`}><b>{p.name}</b></a><div className="note ltr">/p/{p.slug}</div></td>
                <td>{cats.find((c) => c.id === p.categoryId)?.name ?? "—"}</td>
                <td><span className={`pill ${p.status}`}>{ST[p.status]}</span></td>
                <td className="num">{toman(p.price)}{p.compareAtPrice ? <div className="note" style={{ textDecoration: "line-through" }}>{toman(p.compareAtPrice)}</div> : null}</td>
                <td className="num"><span className={`pill ${Number(stock) <= 0 ? "off" : ""}`}>{fa(Number(stock))}</span></td>
                <td className="num">{fa(Number(sold))}</td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={7} className="note">محصولی پیدا نشد. <a href="/admin/products/new">اولین محصول را بسازید</a>.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
