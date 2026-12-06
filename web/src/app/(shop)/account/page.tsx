import { desc, eq } from "drizzle-orm";
import { getCustomer } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { ORDER_STATUS, toman } from "@/lib/format";
import { customerTier } from "@/lib/orders";
import { getSetting } from "@/lib/settings";
import { Login } from "@/components/shop/Login";
import { AccountShell } from "./shell";
import { saveProfile } from "./actions";
import { TierCard } from "./tier";

export const dynamic = "force-dynamic";
export const metadata = { title: "حساب من", robots: { index: false } };

export default async function Account({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const c = await getCustomer();
  const next = (await searchParams).next || "/account";
  if (!c) {
    const sms = await getSetting("sms");
    return (
      <div className="w band">
        {sms.enabled && sms.otpTemplate ? <Login next={next.startsWith("/") && !next.startsWith("//") ? next : "/account"} /> : <p className="empty">ورود با موبایل به‌زودی فعال می‌شود.</p>}
      </div>
    );
  }
  const db = await getDb();
  const last = await db.query.orders.findFirst({ where: eq(schema.orders.customerId, c.id), orderBy: [desc(schema.orders.id)] });
  const loyalty = await getSetting("loyalty");
  return (
    <AccountShell path="/account" title={`سلام ${c.name || ""}`.trim()}>
      {loyalty.enabled && <TierCard t={await customerTier(c.id)} />}
      <div className="cards3" style={{ marginBottom: 28 }}>
        {last && <a className="card" href={`/order/${last.number}`}><b>آخرین سفارش</b><span>{last.number} · {ORDER_STATUS[last.status]} · {toman(last.total)}</span></a>}
        <a className="card" href="/account/sizes"><b>اندازه‌های من</b><span>برای پیشنهاد سایز در هر محصول</span></a>
        <a className="card" href="/account/wishlist"><b>علاقه‌مندی‌ها</b><span>{c.wishlist.length.toLocaleString("fa-IR")} محصول</span></a>
      </div>
      <form action={saveProfile} className="panel" style={{ maxWidth: 560, display: "grid", gap: 14 }}>
        <b style={{ fontWeight: 500 }}>اطلاعات حساب</b>
        <label className="f">نام و نام خانوادگی<input className="field" name="name" defaultValue={c.name} /></label>
        <label className="f">ایمیل (اختیاری)<input className="field" name="email" type="email" dir="ltr" defaultValue={c.email} /></label>
        <label className="f">موبایل<input className="field" value={c.mobile} disabled dir="ltr" /></label>
        <button className="btn" type="submit">ذخیره</button>
      </form>
    </AccountShell>
  );
}
