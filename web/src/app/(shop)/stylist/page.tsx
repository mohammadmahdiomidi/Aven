import { StyleFinder } from "@/components/shop/Boutique";
import { getSetting } from "@/lib/settings";
import { listProducts } from "@/lib/catalog";
import { and, eq, gt } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { visibleSql, vipAccess } from "@/lib/vip";
import { fa } from "@/lib/format";

export const metadata = { title: "انتخاب استایل", alternates: { canonical: "/stylist" } };
export default async function Stylist() {
  const shop = await getSetting("shop");
  const db = await getDb();
  const p = schema.products, v = schema.variants;
  const [inventory, [portrait]] = await Promise.all([
    db.selectDistinct({ occasions:p.occasions, size:v.size, price:v.price, base:p.price })
      .from(p).innerJoin(v,eq(p.id,v.productId))
      .where(and(eq(p.status,"active"),visibleSql(await vipAccess()),eq(v.isActive,true),gt(v.stock,0))),
    listProducts({available:true,limit:1}),
  ]);
  const bounds = shop.priceRanges.map(Number).filter(n => n > 0);
  const choices = inventory.map(row => ({
    occasions: row.occasions.filter(o=>shop.occasions.includes(o)), size:row.size,
    budget: String(bounds.filter(n => n <= (row.price ?? row.base)).length),
  }));
  const occasions = shop.occasions.filter(o => choices.some(c => c.occasions.includes(o)));
  const sizes = shop.sizes.filter(s => choices.some(c => c.size === s));
  const budgets = bounds.length ? [...bounds,0].map((n,i) => ({
    label: i === 0 ? `کمتر از ${fa(n)}` : !n ? `از ${fa(bounds[i-1])} به بالا` : `از ${fa(bounds[i-1])} تا کمتر از ${fa(n)}`,
    value: String(i),
  })).filter(b=>choices.some(c=>c.budget===b.value)) : [];
  return <section className="w band style-finder">
    <article>
      <span className="collection-kicker" dir="ltr">AVEN STYLIST</span>
      <h1>انتخاب استایل</h1>
      <p className="muted">هر گزینه‌ای را که می‌خواهید انتخاب کنید. با لمس دوباره، انتخاب را بردارید.</p>
      {choices.length ? <StyleFinder sizes={sizes} occasions={occasions} budgets={budgets} choices={choices}/>
        : <a className="link" href="/shop">مشاهدهٔ کالکشن</a>}
    </article>
    {portrait && <img src={portrait.image} alt={portrait.name} srcSet={portrait.imageSet || undefined} sizes="45vw" />}
  </section>;
}
