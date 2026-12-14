import { and, asc, eq } from "drizzle-orm";
import { getSetting } from "@/lib/settings";
import { requireAdmin } from "@/lib/admin";
import { getDb, schema } from "@/lib/db";
import { PROVINCES } from "@/lib/format";
import { Flash, type SP } from "@/components/admin/Flash";
import { ManualOrder } from "./form";

export const metadata = { title: "ثبت سفارش دستی" };

export default async function NewOrder({ searchParams }: { searchParams: SP }) {
  await requireAdmin("orders");
  const db = await getDb();
  const vars = await db
    .select({ id: schema.variants.id, size: schema.variants.size, stock: schema.variants.stock, vprice: schema.variants.price, name: schema.products.name, price: schema.products.price, color: schema.colors.name })
    .from(schema.variants)
    .innerJoin(schema.products, eq(schema.variants.productId, schema.products.id))
    .leftJoin(schema.colors, eq(schema.variants.colorId, schema.colors.id))
    .where(and(eq(schema.variants.isActive, true), eq(schema.products.status, "active")))
    .orderBy(asc(schema.products.name), asc(schema.variants.id));
  const ship = await db.query.shippingMethods.findMany({ where: eq(schema.shippingMethods.isActive, true), orderBy: [asc(schema.shippingMethods.sort)] });
  return (
    <>
      <div className="ad-top"><h1>ثبت سفارش دستی</h1></div>
      <p className="note" style={{ marginTop: -8 }}>برای سفارش‌های اینستاگرام، تلفن یا حضوری. موجودی و گزارش‌ها یکی می‌ماند. پس از ثبت، یا لینک پرداخت را برای مشتری بفرستید، یا اگر پول را گرفته‌اید «پرداخت‌شده» بزنید.</p>
      <Flash sp={await searchParams} />
      <ManualOrder
        variants={vars.map((v) => ({ id: v.id, label: [v.name, v.size, v.color].filter(Boolean).join(" · "), price: v.vprice ?? v.price, stock: v.stock }))}
        holidays={(await getSetting("shop")).holidays}
        shipping={ship.map(({ id, name, cost, cities, provinces, cutoffHour }) => ({ id, name, cost, cities, provinces, cutoffHour }))}
        provinces={PROVINCES}
      />
    </>
  );
}
