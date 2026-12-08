import { Listing } from "@/components/shop/Listing";

export const dynamic = "force-dynamic";
export const metadata = { title: "فروشگاه" };

export default async function ShopPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  return <Listing sp={sp} title={sp.sort === "new" ? "جدیدترین‌ها" : "همهٔ محصولات"} />;
}
