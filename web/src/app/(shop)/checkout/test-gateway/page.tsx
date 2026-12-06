import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { toman } from "@/lib/format";
import { getSetting } from "@/lib/settings";

export const dynamic = "force-dynamic";

/** درگاه آزمایشی (فقط وقتی در پنل > تنظیمات > پرداخت «آزمایشی» انتخاب شده). */
export default async function TestGateway({ searchParams }: { searchParams: Promise<{ order?: string; key?: string }> }) {
  const sp = await searchParams;
  if ((await getSetting("payment")).gateway !== "test") notFound();
  const db = await getDb();
  const o = await db.query.orders.findFirst({ where: and(eq(schema.orders.number, sp.order || ""), eq(schema.orders.accessKey, sp.key || "")) });
  if (!o) notFound();
  const cb = `/checkout/callback?order=${encodeURIComponent(o.number)}&key=${o.accessKey}`;
  return (
    <div className="w band" style={{ maxWidth: 520, textAlign: "center" }}>
      <div className="panel">
        <h1 style={{ fontSize: 28 }}>درگاه آزمایشی</h1>
        <p className="muted">این صفحه فقط برای تست خرید است و پولی جابه‌جا نمی‌شود.</p>
        <p>سفارش <b className="ltr">{o.number}</b> — {toman(o.total)}</p>
        <div className="btns" style={{ justifyContent: "center" }}>
          <a className="btn" href={`${cb}&result=ok`}>پرداخت موفق</a>
          <a className="btn lt" href={`${cb}&result=cancel`}>لغو پرداخت</a>
        </div>
      </div>
    </div>
  );
}
