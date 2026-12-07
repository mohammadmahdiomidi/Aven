import { eq } from "drizzle-orm";
import { logAdmin } from "@/lib/audit";
import { notFound, redirect } from "next/navigation";
import { adminFor, requireAdmin } from "@/lib/admin";
import { getDb, schema } from "@/lib/db";
import { toJalaliInput } from "@/lib/format";
import { bool, int, intOrNull, jdate, str } from "@/lib/form";
import { Flash, type SP } from "@/components/admin/Flash";
import { Confirm } from "@/components/admin/Confirm";

export const metadata = { title: "کد تخفیف" };

async function save(id: number | null, fd: FormData) {
  "use server";
  const me = await adminFor("marketing");
  const db = await getDb();
  const code = str(fd, "code", 40).toUpperCase().replace(/\s+/g, "");
  const back = `/admin/coupons/${id ?? "new"}`;
  if (!/^[A-Z0-9_-]{3,40}$/.test(code)) redirect(`${back}?err=${encodeURIComponent("کد فقط حروف انگلیسی، عدد، - و _ (حداقل ۳ حرف).")}`);
  const type = str(fd, "type") === "fixed" ? "fixed" : "percent";
  const amount = int(fd, "amount");
  if (amount <= 0 || (type === "percent" && amount > 100)) redirect(`${back}?err=${encodeURIComponent("مقدار تخفیف درست نیست.")}`);
  const startsAt = jdate(fd, "startsAt");
  const endsAt = jdate(fd, "endsAt", true);
  if ((str(fd, "startsAt") && !startsAt) || (str(fd, "endsAt") && !endsAt)) redirect(`${back}?err=${encodeURIComponent("تاریخ را به شکل ۱۴۰۵/۰۹/۱۵ وارد کنید.")}`);
  const dup = await db.query.coupons.findFirst({ where: eq(schema.coupons.code, code) });
  if (dup && dup.id !== id) redirect(`${back}?err=${encodeURIComponent("این کد قبلاً ساخته شده.")}`);
  const data = {
    code,
    type,
    amount,
    description: str(fd, "description", 200),
    maxDiscount: type === "percent" ? intOrNull(fd, "maxDiscount") : null,
    minSubtotal: intOrNull(fd, "minSubtotal"),
    startsAt,
    endsAt,
    usageLimit: intOrNull(fd, "usageLimit"),
    perCustomerLimit: intOrNull(fd, "perCustomerLimit"),
    firstOrderOnly: bool(fd, "firstOrderOnly"),
    freeShipping: bool(fd, "freeShipping"),
    isActive: bool(fd, "isActive"),
  };
  let cid = id;
  if (cid) await db.update(schema.coupons).set(data).where(eq(schema.coupons.id, cid));
  else cid = (await db.insert(schema.coupons).values(data).returning({ id: schema.coupons.id }))[0].id;
  await logAdmin(me.id, "coupon.save", code, `${type === "percent" ? `${amount}%` : amount}`);
  redirect(`/admin/coupons/${cid}?ok=1`);
}
async function remove(id: number) {
  "use server";
  await adminFor("marketing");
  const db = await getDb();
  await db.delete(schema.coupons).where(eq(schema.coupons.id, id));
  redirect("/admin/coupons?ok=" + encodeURIComponent("حذف شد."));
}

export default async function Coupon({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  await requireAdmin("marketing");
  const raw = (await params).id;
  const db = await getDb();
  const c = raw === "new" ? null : await db.query.coupons.findFirst({ where: eq(schema.coupons.id, Number(raw) || 0) });
  if (raw !== "new" && !c) notFound();
  return (
    <>
      <div className="ad-top">
        <h1>{c ? <span className="ltr">{c.code}</span> : "کد تخفیف تازه"}</h1>
        {c && <form action={remove.bind(null, c.id)}><Confirm text="این کد حذف شود؟" label="حذف" className="btn bad" /></form>}
      </div>
      <Flash sp={await searchParams} />
      <form action={save.bind(null, c?.id ?? null)} className="box" style={{ display: "grid", gap: 14 }}>
        <div className="g3">
          <label className="f">کد<input className="in ltr" name="code" defaultValue={c?.code} required placeholder="AVEN10" /></label>
          <label className="f">نوع
            <select className="in" name="type" defaultValue={c?.type ?? "percent"}>
              <option value="percent">درصدی</option>
              <option value="fixed">مبلغ ثابت (تومان)</option>
            </select>
          </label>
          <label className="f">مقدار (درصد یا تومان)<input className="in ltr" name="amount" defaultValue={c?.amount} required /></label>
        </div>
        <label className="f">پیام پس از اعمال کد (اختیاری)<input className="in" name="description" defaultValue={c?.description} placeholder="۱۰٪ تخفیف خرید اول اعمال شد" /></label>
        <div className="g3">
          <label className="f">سقف تخفیف درصدی (تومان)<input className="in ltr" name="maxDiscount" defaultValue={c?.maxDiscount ?? ""} /></label>
          <label className="f">حداقل مبلغ خرید (تومان)<input className="in ltr" name="minSubtotal" defaultValue={c?.minSubtotal ?? ""} /></label>
          <label className="f">سقف کل استفاده<input className="in ltr" name="usageLimit" defaultValue={c?.usageLimit ?? ""} /></label>
        </div>
        <div className="g3">
          <label className="f">از تاریخ (شمسی)<input className="in ltr" name="startsAt" defaultValue={toJalaliInput(c?.startsAt, false)} placeholder="1405/09/15" /></label>
          <label className="f">تا تاریخ (تا پایان همان روز)<input className="in ltr" name="endsAt" defaultValue={toJalaliInput(c?.endsAt, false)} placeholder="1405/10/01" /></label>
          <label className="f">دفعات برای هر مشتری<input className="in ltr" name="perCustomerLimit" defaultValue={c?.perCustomerLimit ?? ""} /></label>
        </div>
        <div className="row">
          <label className="chk"><input type="checkbox" name="firstOrderOnly" defaultChecked={c?.firstOrderOnly} /> فقط برای اولین خرید</label>
          <label className="chk"><input type="checkbox" name="freeShipping" defaultChecked={c?.freeShipping} /> ارسال رایگان هم بدهد</label>
          <label className="chk"><input type="checkbox" name="isActive" defaultChecked={c?.isActive ?? true} /> فعال</label>
        </div>
        {c && <p className="note">تاکنون {c.usedCount.toLocaleString("fa-IR")} بار در سفارش‌های پرداخت‌شده استفاده شده.</p>}
        <div className="row"><button className="btn">ذخیره</button><a className="btn lt" href="/admin/coupons">بازگشت</a></div>
      </form>
    </>
  );
}
