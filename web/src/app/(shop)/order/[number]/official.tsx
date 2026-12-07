/** بخش «فاکتور رسمی» در صفحهٔ سفارش: درخواست با اطلاعات پروفایل، وضعیت، و لینک فاکتور رسمی پس از صدور. */
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { getCustomer } from "@/lib/auth";
import { cleanBilling } from "@/lib/billing";
import { getDb, schema } from "@/lib/db";
import { jdate } from "@/lib/format";
import { notifyAdmins } from "@/lib/jobs";
import { BillingFields } from "@/components/shop/BillingFields";

async function request(orderId: number, back: string, fd: FormData) {
  "use server";
  const db = await getDb();
  const o = await db.query.orders.findFirst({ where: eq(schema.orders.id, orderId) });
  const me = await getCustomer();
  const key = new URL(back, "http://x").searchParams.get("key");
  if (!o || !((key && key === o.accessKey) || (me && me.id === o.customerId))) redirect("/");
  const { billing, errors } = cleanBilling(Object.fromEntries(fd));
  const sep = back.includes("?") ? "&" : "?";
  if (errors.length) redirect(`${back}${sep}ierr=${encodeURIComponent(errors.join(" "))}#official`);
  const ex = await db.query.invoiceRequests.findFirst({ where: eq(schema.invoiceRequests.orderId, o.id) });
  if (ex && ex.status !== "rejected") redirect(`${back}${sep}r=${Date.now()}#official`);
  if (ex) await db.update(schema.invoiceRequests).set({ billing, status: "requested", adminNote: "", createdAt: new Date() }).where(eq(schema.invoiceRequests.id, ex.id));
  else await db.insert(schema.invoiceRequests).values({ orderId: o.id, customerId: me?.id ?? o.customerId, billing });
  if (me && fd.get("saveProfile") === "on") await db.update(schema.customers).set({ billing }).where(eq(schema.customers.id, me.id));
  await db.insert(schema.orderEvents).values({ orderId: o.id, message: `درخواست فاکتور رسمی (${billing.type === "company" ? "حقوقی" : "حقیقی"}: ${billing.name})` });
  await notifyAdmins(`درخواست فاکتور رسمی برای سفارش ${o.number} (${billing.name})`, "", 0).catch(() => 0);
  // پارامتر تازه تا صفحه دوباره ساخته شود (تغییر فقط #… صفحه را تازه نمی‌کند)
  redirect(`${back}${sep}r=${Date.now()}#official`);
}

export async function OfficialInvoice({ order, back, error = "" }: { order: { id: number; number: string; accessKey: string; customerId: number | null }; back: string; error?: string }) {
  const db = await getDb();
  const req = await db.query.invoiceRequests.findFirst({ where: eq(schema.invoiceRequests.orderId, order.id) });
  const me = await getCustomer();
  const profile = me && me.id === order.customerId ? me.billing : {};
  const err = error;
  return (
    <section className="official-box" id="official">
      <h2>فاکتور رسمی</h2>
      {req?.status === "issued" ? (
        <>
          <p className="muted">فاکتور رسمی به نام <b>{req.billing.name}</b> در {jdate(req.issuedAt)} صادر شد.</p>
          <a className="btn" href={`/invoice/${encodeURIComponent(order.number)}?key=${order.accessKey}&official=1`} target="_blank" rel="noopener">مشاهده و چاپ فاکتور رسمی</a>
        </>
      ) : req?.status === "requested" ? (
        <p className="muted">درخواست شما به نام <b>{req.billing.name}</b> در {jdate(req.createdAt)} ثبت شد و پس از صدور، همین‌جا قابل دریافت است و پیامک می‌شود.</p>
      ) : (
        <details open={!!err || req?.status === "rejected"}>
          <summary className="link" style={{ cursor: "pointer" }}>برای این خرید فاکتور رسمی (با کد اقتصادی) لازم دارید؟</summary>
          {req?.status === "rejected" && <p className="err">درخواست قبلی رد شد{req.adminNote ? `: ${req.adminNote}` : "."} لطفاً اطلاعات را اصلاح و دوباره ثبت کنید.</p>}
          {err && <p className="err" role="alert">{err}</p>}
          <form action={request.bind(null, order.id, back)} style={{ display: "grid", gap: 14, marginTop: 14 }}>
            <BillingFields initial={req?.billing ?? profile ?? {}} />
            {me && me.id === order.customerId && <label className="fit-in"><input type="checkbox" name="saveProfile" defaultChecked /> ذخیره در «اطلاعات فاکتور رسمی» حساب من</label>}
            <div><button className="btn">درخواست فاکتور رسمی</button></div>
          </form>
        </details>
      )}
    </section>
  );
}
