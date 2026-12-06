import { eq } from "drizzle-orm";
import { getCustomer } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { AccountShell } from "../shell";
import { deleteAddress } from "../actions";

export const dynamic = "force-dynamic";

export default async function Addresses() {
  const c = await getCustomer();
  const db = await getDb();
  const list = c ? await db.query.addresses.findMany({ where: eq(schema.addresses.customerId, c.id) }) : [];
  return (
    <AccountShell path="/account/addresses" title="نشانی‌ها">
      {list.length ? (
        <div className="cards3">
          {list.map((a) => (
            <div className="card" key={a.id}>
              <b>{a.name}</b>
              <span>{a.province}، {a.city}، {a.address}</span>
              <span className="ltr" style={{ textAlign: "right" }}>{a.postcode} · {a.mobile}</span>
              <form action={deleteAddress}><input type="hidden" name="id" value={a.id} /><button className="rm" type="submit">حذف</button></form>
            </div>
          ))}
        </div>
      ) : (
        <p className="empty">نشانی ذخیره‌شده‌ای ندارید. هنگام خرید می‌توانید نشانی را ذخیره کنید.</p>
      )}
    </AccountShell>
  );
}
