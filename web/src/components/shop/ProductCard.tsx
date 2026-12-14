import type { CardProduct } from "@/lib/catalog";
import { CatIcon } from "../Icons";
import { WishButton } from "./Client";

const toman = (n: number) => `${n.toLocaleString("fa-IR")} تومان`;

export function ProductCard({ p, priority }: { p: CardProduct; priority?: boolean }) {
  return (
    <li className="pc">
      <a className="ph" href={`/p/${p.slug}`} aria-label={p.name}>
        {p.image ? (
          <>
            <img src={p.image} srcSet={p.imageSet || undefined} sizes="(max-width:600px) 50vw, (max-width:980px) 33vw, 300px" alt="" loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : "auto"} />
            {p.hoverImage && <img className="alt" src={p.hoverImage} alt="" loading="lazy" aria-hidden="true" />}
          </>
        ) : (
          <span className="ph-empty"><CatIcon name="party" /></span>
        )}
        {p.mediaLabel && <span className="media-label">{p.mediaLabel}</span>}
        {p.sizes.length > 0 && (
          <span className="pc-sizes" aria-label={`سایزهای موجود: ${p.sizes.join("، ")}`}>
            {p.sizes.map((s) => <b key={s}>{s}</b>)}
          </span>
        )}
      </a>
      {p.badge && <span className="badge">{p.badge}</span>}
      <WishButton id={p.id} />
      <div className="pi">
        <h3><a href={`/p/${p.slug}`}>{p.name}</a></h3>
        {p.colors.length > 1 && (
          <span className="pc-colors" aria-label={`رنگ‌ها: ${p.colors.map((c) => c.name).join("، ")}`}>
            {p.colors.slice(0, 6).map((c) => <i key={c.name} title={c.name} style={{ background: c.hex }} />)}
          </span>
        )}
        <div className="m">
          <span>{p.category}</span>
          <span className="price">
            {p.compareAtPrice && p.compareAtPrice > p.price && <del>{toman(p.compareAtPrice)}</del>}
            {p.fromPrice && "از "}{toman(p.price)}
          </span>
        </div>
      </div>
    </li>
  );
}

export function ProductGrid({ items, prioritize = false }: { items: CardProduct[]; prioritize?: boolean }) {
  return (
    <ul className="grid">
      {items.map((p, index) => (
        <ProductCard key={p.id} p={p} priority={prioritize && index < 2} />
      ))}
    </ul>
  );
}
