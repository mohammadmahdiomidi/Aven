import { desc } from "drizzle-orm";
import { requireAdmin } from "@/lib/admin";
import { getDb, schema } from "@/lib/db";
import { fa, jdate, toman } from "@/lib/format";
import { Flash, type SP } from "@/components/admin/Flash";

export const metadata = { title: "کدهای تخفیف" };

export default async function Coupons({ searchParams }: { searchParams: SP }) {
  await requireAdmin("marketing");
  const db = await getDb();
  const list = await db.select().from(schema.coupons).orderBy(desc(schema.coupons.id));
  const now = Date.now();
  return (
    <>
      <div className="ad-top"><h1>کدهای تخفیف</h1><a className="btn" href="/admin/coupons/new">+ کد تازه</a></div>
      <Flash sp={await searchParams} />
      <div className="box scroll">
        <table className="tbl">
          <thead><tr><th>کد</th><th>تخفیف</th><th>شرایط</th><th>بازه</th><th className="num">استفاده</th><th>وضعیت</th></tr></thead>
          <tbody>
            {list.map((c) => {
              const expired = c.endsAt && c.endsAt.getTime() < now;
              const full = c.usageLimit && c.usedCount >= c.usageLimit;
              return (
                <tr key={c.id}>
                  <td><a href={`/admin/coupons/${c.id}`} className="ltr"><b>{c.code}</b></a><div className="note">{c.description}</div></td>
                  <td>{c.type === "percent" ? `${fa(c.amount)}٪${c.maxDiscount ? ` (تا ${toman(c.maxDiscount)})` : ""}` : toman(c.amount)}{c.freeShipping && <div className="note">+ ارسال رایگان</div>}</td>
                  <td className="note">{[c.minSubtotal && `حداقل ${toman(c.minSubtotal)}`, c.firstOrderOnly && "فقط خرید اول", c.perCustomerLimit && `هر نفر ${fa(c.perCustomerLimit)} بار`].filter(Boolean).join(" · ") || "—"}</td>
                  <td className="note">{c.startsAt || c.endsAt ? `${jdate(c.startsAt) || "…"} تا ${jdate(c.endsAt) || "…"}` : "همیشه"}</td>
                  <td className="num">{fa(c.usedCount)}{c.usageLimit ? ` از ${fa(c.usageLimit)}` : ""}</td>
                  <td><span className={`pill ${c.isActive && !expired && !full ? "on" : "off"}`}>{!c.isActive ? "خاموش" : expired ? "منقضی" : full ? "تمام شد" : "فعال"}</span></td>
                </tr>
              );
            })}
            {!list.length && <tr><td colSpan={6} className="note">کدی تعریف نشده.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
