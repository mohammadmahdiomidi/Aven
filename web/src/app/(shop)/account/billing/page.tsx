import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { getCustomer } from "@/lib/auth";
import { cleanBilling } from "@/lib/billing";
import { getDb, schema } from "@/lib/db";
import { BillingFields } from "@/components/shop/BillingFields";
import { AccountShell } from "../shell";

export const dynamic = "force-dynamic";

async function save(fd: FormData) {
  "use server";
  const c = await getCustomer();
  if (!c) redirect("/account");
  const { billing, errors } = cleanBilling(Object.fromEntries(fd));
  if (errors.length) redirect(`/account/billing?err=${encodeURIComponent(errors.join(" "))}`);
  const db = await getDb();
  await db.update(schema.customers).set({ billing }).where(eq(schema.customers.id, c.id));
  redirect("/account/billing?ok=1");
}

export default async function BillingPage({ searchParams }: { searchParams: Promise<{ ok?: string; err?: string }> }) {
  const c = await getCustomer();
  const sp = await searchParams;
  return (
    <AccountShell path="/account/billing" title="اطلاعات فاکتور رسمی">
      <p className="note" style={{ maxWidth: 640 }}>اگر برای خریدهایتان فاکتور رسمی (با کد اقتصادی) لازم دارید، اطلاعات را یک بار اینجا ثبت کنید. سپس در صفحهٔ هر سفارش با «درخواست فاکتور رسمی» همین اطلاعات خودکار پر می‌شود.</p>
      {sp.err && <p className="err" role="alert">{sp.err}</p>}
      {sp.ok && <p className="ok" style={{ color: "var(--good)" }}>ذخیره شد.</p>}
      <form action={save} style={{ maxWidth: 640, display: "grid", gap: 16 }}>
        <BillingFields initial={c?.billing ?? {}} />
        <div><button className="btn">ذخیره</button></div>
      </form>
    </AccountShell>
  );
}
