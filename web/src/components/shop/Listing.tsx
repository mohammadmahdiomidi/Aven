import { filterFacets, getCategories, listProducts } from "@/lib/catalog";
import { logSearch } from "@/lib/search";
import { getSetting } from "@/lib/settings";
import { PageStage } from "./PageStage";
import { ProductGrid } from "./ProductCard";

type SP = { available?: string; sort?: string; size?: string; q?: string; view?: string; occ?: string; color?: string; fabric?: string; price?: string };

const faN = (n: number) => (n >= 1_000_000 ? `${(n / 1_000_000).toLocaleString("fa-IR")} میلیون` : n.toLocaleString("fa-IR"));

/** فهرست محصولات با نوار فیلتر (دسته، سایز، مرتب‌سازی، جست‌وجو). همه با نشانی (قابل اشتراک). */
export async function Listing({ category, sp, title, banner }: { category?: string; sp: SP; title: string; banner?: React.ReactNode }) {
  const shop = await getSetting("shop");
  const sizes = (sp.size || "").split(",").filter((s) => shop.sizes.includes(s));
  const facets = await filterFacets();
  const occ = shop.occasions.includes(sp.occ || "") ? sp.occ : undefined;
  const colorIds = (sp.color || "").split(",").map(Number).filter((id) => facets.colors.some((c) => c.id === id));
  const fabric = facets.fabrics.includes(sp.fabric || "") ? sp.fabric : undefined;
  // بازه‌های قیمت از مرزهای تنظیمات: «0» = زیر مرز اول، «i» = بین مرز i-1 و i، آخری = بالای مرز آخر
  const bounds = shop.priceRanges.map(Number).filter((x) => x > 0);
  const ranges = bounds.length ? [...bounds.map((b, i) => ({ min: i ? bounds[i - 1] : 0, max: b })), { min: bounds[bounds.length - 1], max: 0 }] : [];
  const pr = sp.price !== undefined && ranges[Number(sp.price)] ? ranges[Number(sp.price)] : undefined;
  const rangeLabel = (r: { min: number; max: number }) => (!r.min ? `زیر ${faN(r.max)}` : !r.max ? `بالای ${faN(r.min)}` : `${faN(r.min)} تا ${faN(r.max)}`);
  const [cats, items] = await Promise.all([
    getCategories(),
    listProducts({ category, available: sp.available === "1", sort: sp.sort, size: sizes, q: sp.q, exclusiveOnly: sp.view === "private", occasion: occ, colors: colorIds, fabric, min: pr?.min || undefined, max: pr?.max || undefined }),
  ]);
  if (sp.q) await logSearch(sp.q, items.length);
  const base = category ? `/c/${category}` : "/shop";
  const qs = (patch: Record<string, string | undefined>) => {
    const u = new URLSearchParams();
    const next = { available: sp.available === "1" ? "1" : undefined, sort: sp.sort, size: sizes.join(",") || undefined, q: sp.q, view: sp.view, occ, color: colorIds.join(",") || undefined, fabric, price: pr ? sp.price : undefined, ...patch };
    Object.entries(next).forEach(([k, v]) => v && u.set(k, v));
    const s = u.toString();
    return s ? `?${s}` : "";
  };
  const available = sp.available === "1";
  const active = [available && "فقط موجود", occ, ...sizes, ...facets.colors.filter(c => colorIds.includes(c.id)).map(c => c.name), fabric, pr && rangeLabel(pr)].filter(Boolean);
  const heading = sp.q ? `نتیجهٔ جست‌وجو برای «${sp.q}»` : sp.view === "private" ? (await getSetting("privateSale")).label : occ || title;
  return (
    <>
    {banner ?? <PageStage title={heading} kicker={occ ? "Occasion" : sp.q ? "Search" : "Collection"} sub={`${items.length.toLocaleString("fa-IR")} قطعه`} />}
    <div className="w band shop-list">
      <div className="filters">
        <div className="chips">
          <a className="chip" href={`/shop${qs({ q: undefined })}`} aria-current={!category && sp.sort !== "new" ? "true" : "false"}>همه</a>
          <a className="chip" href={`/shop${qs({ sort:"new", q:undefined })}`} aria-current={!category && sp.sort === "new" ? "true" : "false"}>جدیدترین‌ها</a>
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
                <a key={s} className="chip sm" aria-current={on} href={`${base}${qs({ size: next.join(",") || undefined })}`}>{s}</a>
              );
            })}
          </div>
        )}
        <span className="sp" />
        <form action={base}>
          {sp.available === "1" && <input type="hidden" name="available" value="1"/>}
          {sp.view === "private" && <input type="hidden" name="view" value="private"/>}
          {sizes.length > 0 && <input type="hidden" name="size" value={sizes.join(",")} />}
          {sp.q && <input type="hidden" name="q" value={sp.q} />}
          {occ && <input type="hidden" name="occ" value={occ} />}
          {colorIds.length > 0 && <input type="hidden" name="color" value={colorIds.join(",")} />}
          {fabric && <input type="hidden" name="fabric" value={fabric} />}
          {pr && <input type="hidden" name="price" value={sp.price} />}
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
      {(shop.occasions.length > 0 || facets.colors.length > 0 || facets.fabrics.length > 0 || ranges.length > 0) && (
        <details className="more-f" open={!available && !!(occ || colorIds.length || fabric || pr)}>
          <summary>فیلترهای بیشتر{active.length > 0 && " · " + active.join("، ")}</summary>
          <div className="mf-body">
            <div className="mf-row">
              <span>موجودی</span>
              <div className="chips"><a className="chip sm" aria-current={available} href={`${base}${qs({ available:available ? undefined : "1" })}`}>فقط موجود</a></div>
            </div>
            {shop.occasions.length > 0 && (
              <div className="mf-row">
                <span>مناسبت</span>
                <div className="chips">
                  {shop.occasions.map((o) => (
                    <a key={o} className="chip sm" aria-current={occ === o} href={`${base}${qs({ occ: occ === o ? undefined : o })}`}>{o}</a>
                  ))}
                </div>
              </div>
            )}
            {facets.colors.length > 0 && (
              <div className="mf-row">
                <span>رنگ</span>
                <div className="chips">
                  {facets.colors.map((c) => {
                    const on = colorIds.includes(c.id);
                    const next = on ? colorIds.filter((x) => x !== c.id) : [...colorIds, c.id];
                    return (
                      <a key={c.id} className="chip sm sw-chip" aria-current={on} href={`${base}${qs({ color: next.join(",") || undefined })}`}>
                        <i style={{ background: c.hex }} />{c.name}
                      </a>
                    );
                  })}
                </div>
              </div>
            )}
            {ranges.length > 0 && (
              <div className="mf-row">
                <span>قیمت (تومان)</span>
                <div className="chips">
                  {ranges.map((r, i) => (
                    <a key={i} className="chip sm" aria-current={pr === r} href={`${base}${qs({ price: pr === r ? undefined : String(i) })}`}>{rangeLabel(r)}</a>
                  ))}
                </div>
              </div>
            )}
            {facets.fabrics.length > 0 && (
              <div className="mf-row">
                <span>جنس</span>
                <div className="chips">
                  {facets.fabrics.map((f) => (
                    <a key={f} className="chip sm" aria-current={fabric === f} href={`${base}${qs({ fabric: fabric === f ? undefined : f })}`}>{f}</a>
                  ))}
                </div>
              </div>
            )}
            {active.length > 0 && <a className="mf-clear" href={`${base}${qs({ available: undefined, size: undefined, occ: undefined, color: undefined, fabric: undefined, price: undefined })}`}>پاک کردن فیلترها</a>}
          </div>
        </details>
      )}
      {items.length ? <ProductGrid items={items} prioritize /> : (
        <p className="empty">محصولی با این مشخصات پیدا نشد. <a href="/shop">همهٔ محصولات</a></p>
      )}
    </div>
    </>
  );
}

function SortAutoSubmit() {
  return <script dangerouslySetInnerHTML={{ __html: "document.getElementById('sort').addEventListener('change',function(){this.form.submit()})" }} />;
}
