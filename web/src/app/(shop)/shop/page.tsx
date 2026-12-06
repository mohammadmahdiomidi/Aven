import { Listing } from "@/components/shop/Listing";

export const dynamic = "force-dynamic";
export const metadata = { title: "فروشگاه" };

export default async function ShopPage({ searchParams }: { searchParams: Promise<{ sort?: string; size?: string; q?: string }> }) {
  const sp = await searchParams;
  return <Listing sp={sp} title={sp.sort === "new" ? "جدیدترین‌ها" : "همهٔ محصولات"} />;
}
