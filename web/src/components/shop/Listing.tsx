import { getCategories, listProducts } from "@/lib/catalog";
import { logSearch } from "@/lib/search";
import { getSetting } from "@/lib/settings";
import { ProductGrid } from "./ProductCard";

type SP = { sort?: string; size?: string; q?: string; view?: string };

/** فهرست محصولات با نوار فیلتر (دسته، سایز، مرتب‌سازی، جست‌وجو). همه با نشانی (قابل اشتراک). */
export async function Listing({ category, sp, title, banner }: { category?: string; sp: SP; title: string; banner?: React.ReactNode }) {
  const shop = await getSetting("shop");
  const sizes = (sp.size || "").split(",").filter((s) => shop.sizes.includes(s));
  const [cats, items] = await Promise.all([getCategories(), listProducts({ category, sort: sp.sort, size: sizes, q: sp.q, exclusiveOnly: sp.view === "private" })]);
  if (sp.q) await logSearch(sp.q, items.length);
  const base = category ? `/c/${category}` : "/shop";
  const qs = (patch: Record<string, string | undefined>) => {
    const u = new URLSearchParams();
    const next = { sort: sp.sort, size: sizes.join(",") || undefined, q: sp.q, view: sp.view, ...patch };
    Object.entries(next).forEach(([k, v]) => v && u.set(k, v));
    const s = u.toString();
    return s ? `?${s}` : "";
  };
  return (
    <div className="w band">
      {banner ?? <h1 className="page-title">{sp.q ? `نتیجهٔ جست‌وجو برای «${sp.q}»` : sp.view === "private" ? (await getSetting("privateSale")).label : title}</h1>}
      <div className="filters">
        <div className="chips">
          <a className="chip" href={`/shop${qs({ q: undefined })}`} aria-current={!category && sp.sort !== "new" ? "true" : "false"}>همه</a>
          <a className="chip" href={`/shop?sort=new`} aria-current={!category && sp.sort === "new" ? "true" : "false"}>جدیدترین‌ها</a>
          {cats.map((c) => (
            <a key={c.id} className="chip" href={`/c/${c.slug}${qs({ q: undefined })}`} aria-current={c.slug === category ? "true" : "false"}>{c.name}</a>
          ))}
        </div>
        {category !== "acc" && (
          <div className="chips sizes-f" aria-label="فیلتر سایز">
            {shop.sizes.map((s) => {
              const on = sizes.includes(s);
              const next = on ? sizes.filter((x) => x !== s) : [...sizes, s];
              return (
                <a key={s} className="chip sm" aria-pressed={on} href={`${base}${qs({ size: next.join(",") || undefined })}`}>{s}</a>
              );
            })}
          </div>
        )}
        <span className="sp" />
        <form action={base}>
          {sizes.length > 0 && <input type="hidden" name="size" value={sizes.join(",")} />}
          {sp.q && <input type="hidden" name="q" value={sp.q} />}
          <label className="sr" htmlFor="sort">مرتب‌سازی</label>
          <select id="sort" className="sort" name="sort" defaultValue={sp.sort || ""}>
            <option value="">پیشنهاد ما</option>
            <option value="new">جدیدترین</option>
            <option value="price">ارزان‌ترین</option>
            <option value="price-desc">گران‌ترین</option>
          </select>
          <noscript><button className="chip" type="submit">اعمال</button></noscript>
          <SortAutoSubmit />
        </form>
      </div>
      {items.length ? <ProductGrid items={items} /> : (
        <p className="empty">محصولی با این مشخصات پیدا نشد. <a href="/shop">همهٔ محصولات</a></p>
      )}
    </div>
  );
}

function SortAutoSubmit() {
  return <script dangerouslySetInnerHTML={{ __html: "document.getElementById('sort').addEventListener('change',function(){this.form.submit()})" }} />;
}
