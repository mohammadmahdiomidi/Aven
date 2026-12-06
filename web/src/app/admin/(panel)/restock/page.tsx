import { desc, eq, isNull, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { adminFor, requireAdmin } from "@/lib/admin";
import { getDb, schema } from "@/lib/db";
import { jdate } from "@/lib/format";
import { notifyRestock } from "@/lib/orders";
import { Flash, type SP } from "@/components/admin/Flash";

export const metadata = { title: "منتظر موجودی" };

async function resend(variantId: number) {
  "use server";
  await adminFor("marketing");
  const n = await notifyRestock(variantId);
  redirect(`/admin/restock?ok=${encodeURIComponent(n ? `${n.toLocaleString("fa-IR")} پیامک ارسال شد.` : "پیامکی ارسال نشد (موجودی صفر است یا پیامک/الگوی «موجود شد» تنظیم نشده).")}`);
}

export default async function Restock({ searchParams }: { searchParams: SP }) {
  await requireAdmin("marketing");
  const db = await getDb();
  const rows = await db
    .select({
      variantId: schema.restockRequests.variantId,
      n: sql<number>`count(*)::int`,
      first: sql<string>`min(${schema.restockRequests.createdAt})`,
      name: schema.products.name,
      pid: schema.products.id,
      size: schema.variants.size,
      stock: schema.variants.stock,
      color: schema.colors.name,
    })
    .from(schema.restockRequests)
    .innerJoin(schema.variants, eq(schema.restockRequests.variantId, schema.variants.id))
    .innerJoin(schema.products, eq(schema.variants.productId, schema.products.id))
    .leftJoin(schema.colors, eq(schema.variants.colorId, schema.colors.id))
    .where(isNull(schema.restockRequests.notifiedAt))
    .groupBy(schema.restockRequests.variantId, schema.products.name, schema.products.id, schema.variants.size, schema.variants.stock, schema.colors.name)
    .orderBy(desc(sql`count(*)`));
  return (
    <>
      <div className="ad-top"><h1>منتظر موجودی</h1></div>
      <p className="note" style={{ marginTop: -8 }}>مشتری‌هایی که روی سایز ناموجود «موجود شد، خبرم کن» زده‌اند. با افزایش موجودی، پیامک خودکار می‌رود. این فهرست نشان می‌دهد چه چیزی را دوباره تولید کنید.</p>
      <Flash sp={await searchParams} />
      <div className="box scroll">
        <table className="tbl">
          <thead><tr><th>محصول</th><th>تنوع</th><th className="num">منتظر</th><th>از تاریخ</th><th className="num">موجودی</th><th></th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.variantId}>
                <td><a href={`/admin/products/${r.pid}`}>{r.name}</a></td>
                <td>{[r.size, r.color].filter(Boolean).join(" / ") || "—"}</td>
                <td className="num"><b>{Number(r.n).toLocaleString("fa-IR")}</b> نفر</td>
                <td>{jdate(r.first)}</td>
                <td className="num">{r.stock.toLocaleString("fa-IR")}</td>
                <td>{r.stock > 0 && <form action={resend.bind(null, r.variantId)}><button className="btn lt sm">ارسال پیامک</button></form>}</td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={6} className="note">کسی منتظر نیست.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
