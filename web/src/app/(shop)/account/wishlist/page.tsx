import { getCustomer } from "@/lib/auth";
import { listProducts } from "@/lib/catalog";
import { ProductGrid } from "@/components/shop/ProductCard";
import { AccountShell } from "../shell";

export const dynamic = "force-dynamic";

export default async function Wishlist() {
  const c = await getCustomer();
  const items = c ? await listProducts({ ids: [...c.wishlist].reverse() }) : [];
  return (
    <AccountShell path="/account/wishlist" title="علاقه‌مندی‌ها">
      {items.length ? <ProductGrid items={items} /> : <p className="empty">هنوز چیزی را نپسندیده‌اید. روی قلب هر محصول بزنید.</p>}
    </AccountShell>
  );
}
