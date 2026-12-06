import { desc, eq } from "drizzle-orm";
import { getCustomer } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { jdate, ORDER_STATUS, toman } from "@/lib/format";
import { AccountShell } from "../shell";

export const dynamic = "force-dynamic";

export default async function Orders() {
  const c = await getCustomer();
  const db = await getDb();
  const list = c ? await db.query.orders.findMany({ where: eq(schema.orders.customerId, c.id), orderBy: [desc(schema.orders.id)], limit: 100 }) : [];
  return (
    <AccountShell path="/account/orders" title="سفارش‌ها">
      {list.length ? (
        <div className="scroll">
          <table className="table">
            <thead><tr><th>شماره</th><th>تاریخ</th><th>وضعیت</th><th className="num">مبلغ</th><th></th></tr></thead>
            <tbody>
              {list.map((o) => (
                <tr key={o.id}>
                  <td className="ltr">{o.number}</td>
                  <td>{jdate(o.createdAt)}</td>
                  <td><span className={`st ${o.status}`}>{ORDER_STATUS[o.status]}</span></td>
                  <td className="num">{toman(o.total)}</td>
                  <td>
                    <a href={`/order/${o.number}`}>جزئیات</a>
                    {o.status === "delivered" && <> · <a href={`/review/order/${o.number}`}>ثبت نظر</a></>}
                    {o.status === "delivered" && <> · <a href={`/returns/new?order=${o.number}`}>مرجوعی/تعویض</a></>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="empty">هنوز سفارشی ثبت نکرده‌اید. <a href="/shop">دیدن کالکشن</a></p>
      )}
    </AccountShell>
  );
}
