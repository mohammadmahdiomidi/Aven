import { Listing } from "@/components/shop/Listing";

export const dynamic = "force-dynamic";
export async function generateMetadata({ searchParams }: {searchParams: Promise<Record<string, string | undefined>>}) {
  const sp = await searchParams;
  return { title:"فروشگاه لباس زنانه", description:"کالکشن زنانهٔ آون را بر اساس مناسبت، رنگ، سایز و جنس انتخاب کنید.",
    alternates:{canonical:"/shop"}, ...(sp.q || sp.view ? {robots:{index:false,follow:true}} : {}) };
}

export default async function ShopPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  return <Listing sp={sp} title={sp.sort === "new" ? "جدیدترین‌ها" : "همهٔ محصولات"} />;
}
