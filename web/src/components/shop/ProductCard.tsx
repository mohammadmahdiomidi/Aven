import type { CardProduct } from "@/lib/catalog";
import { CatIcon } from "../Icons";
import { WishButton } from "./Client";

const toman = (n: number) => `${n.toLocaleString("fa-IR")} تومان`;

export function ProductCard({ p }: { p: CardProduct }) {
  return (
    <li className="pc">
      <a className="ph" href={`/p/${p.slug}`} aria-label={p.name}>
        {p.image ? (
          <>
            <img src={p.image} srcSet={p.imageSet || undefined} sizes="(max-width:600px) 50vw, (max-width:980px) 33vw, 300px" alt="" loading="lazy" />
            {p.hoverImage && <img className="alt" src={p.hoverImage} alt="" loading="lazy" aria-hidden="true" />}
          </>
        ) : (
          <span className="ph-empty"><CatIcon name="party" /></span>
        )}
        {p.mediaLabel && <span className="media-label">{p.mediaLabel}</span>}
      </a>
      {p.badge && <span className="badge">{p.badge}</span>}
      <WishButton id={p.id} />
      <div className="pi">
        <h3><a href={`/p/${p.slug}`}>{p.name}</a></h3>
        <div className="m">
          <span>{p.category}</span>
          <span className="price">
            {p.compareAtPrice && p.compareAtPrice > p.price && <del>{toman(p.compareAtPrice)}</del>}
            {toman(p.price)}
          </span>
        </div>
      </div>
    </li>
  );
}

export function ProductGrid({ items }: { items: CardProduct[] }) {
  return (
    <ul className="grid">
      {items.map((p) => (
        <ProductCard key={p.id} p={p} />
      ))}
    </ul>
  );
}
