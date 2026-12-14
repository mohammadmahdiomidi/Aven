import { asc, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { adminFor, requireAdmin } from "@/lib/admin";
import { getDb, schema } from "@/lib/db";
import { PROVINCES } from "@/lib/format";
import { bool, int, str } from "@/lib/form";
import { getSetting } from "@/lib/settings";
import { Flash, type SP } from "@/components/admin/Flash";
import { Confirm } from "@/components/admin/Confirm";

export const metadata = { title: "ارسال" };

async function save(id: number | null, fd: FormData) {
  "use server";
  await adminFor("settings");
  const db = await getDb();
  const name = str(fd, "name", 80);
  if (!name) redirect("/admin/shipping?err=" + encodeURIComponent("نام روش ارسال را وارد کنید."));
  const provs = fd.getAll("provinces").map(String).filter((p) => PROVINCES.includes(p));
  const minDays = str(fd,"minDays") ? int(fd,"minDays") : null;
  const maxDays = str(fd,"maxDays") ? int(fd,"maxDays") : null;
  if ((minDays === null) !== (maxDays === null) ||
    (minDays !== null && maxDays !== null && (minDays < 1 || maxDays > 365 || minDays > maxDays)))
    redirect("/admin/shipping?err=" + encodeURIComponent("بازهٔ روز کاری باید بین ۱ تا ۳۶۵ باشد. هر دو مقدار را وارد کنید یا هر دو را خالی بگذارید."));
  const data = {
    minDays, maxDays,
    name,
    cities: str(fd, "cities", 500),
    cutoffHour: Math.max(0, Math.min(23, int(fd, "cutoffHour"))),
    description: str(fd, "description", 200),
    cost: Math.max(0, int(fd, "cost")),
    provinces: bool(fd, "allProvinces") || !provs.length ? "all" : provs.join(","),
    freeEligible: bool(fd, "freeEligible"),
    trackingUrl: /^https:\/\/[^\s]+$/.test(str(fd, "trackingUrl", 300)) ? str(fd, "trackingUrl", 300) : "",
    sort: int(fd, "sort"),
    isActive: bool(fd, "isActive"),
  };
  if (id) await db.update(schema.shippingMethods).set(data).where(eq(schema.shippingMethods.id, id));
  else await db.insert(schema.shippingMethods).values(data);
  redirect("/admin/shipping?ok=1");
}
async function remove(id: number) {
  "use server";
  await adminFor("settings");
  const db = await getDb();
  await db.delete(schema.shippingMethods).where(eq(schema.shippingMethods.id, id));
  redirect("/admin/shipping?ok=" + encodeURIComponent("حذف شد."));
}

export default async function Shipping({ searchParams }: { searchParams: SP }) {
  await requireAdmin("settings");
  const db = await getDb();
  const list = await db.query.shippingMethods.findMany({ orderBy: [asc(schema.shippingMethods.sort), asc(schema.shippingMethods.id)] });
  const shop = await getSetting("shop");
  const Form = ({ m }: { m?: (typeof list)[number] }) => {
    const sel = m && m.provinces !== "all" ? m.provinces.split(",") : [];
    return (
      <form action={save.bind(null, m?.id ?? null)} style={{ display: "grid", gap: 12 }}>
        <div className="g3">
          <label className="f">نام<input className="in" name="name" defaultValue={m?.name} required placeholder="پیک تهران" /></label>
          <label className="f">هزینه (تومان؛ ۰ = رایگان)<input className="in ltr" name="cost" defaultValue={m?.cost ?? 0} /></label>
          <label className="f">ترتیب<input className="in ltr" name="sort" defaultValue={m?.sort ?? 0} /></label>
        </div>
        <label className="f">شهرهای مجاز (با ویرگول، خالی یعنی همهٔ شهرهای استان‌های انتخابی)
          <input className="in" name="cities" defaultValue={m?.cities} maxLength={500} placeholder="تهران، شهریار" />
        </label>
        <label className="f">پایان پذیرش ارسال همان‌روز به وقت تهران (صفر یعنی بدون محدودیت روز و ساعت)
          <input className="in" name="cutoffHour" type="number" min="0" max="23" defaultValue={m?.cutoffHour ?? 0} />
        </label>
        <div className="g2">
          <label className="f">حداقل روز کاری<input type="number" min="1" max="365" className="in" name="minDays" defaultValue={m?.minDays ?? ""}/></label>
          <label className="f">حداکثر روز کاری<input type="number" min="1" max="365" className="in" name="maxDays" defaultValue={m?.maxDays ?? ""}/></label>
        </div>
        <span className="h">با تعیین ساعت پایان، زمان تحویل همان روز است. برای سایر روش‌ها بازهٔ روز کاری شامل آماده‌سازی و حمل است.</span>
        <label className="f">توضیح (مثل «۱ تا ۲ روز کاری»)<input className="in" name="description" defaultValue={m?.description} /></label>
        <label className="f">نشانی رهگیری (اختیاری؛ {"{code}"} = کد رهگیری)<input className="in ltr" name="trackingUrl" defaultValue={m?.trackingUrl} placeholder="https://tracking.post.ir/?id={code}" /><span className="h">مشتری در صفحهٔ سفارش دکمهٔ «رهگیری مرسوله» می‌بیند.</span></label>
        <details>
          <summary className="note" style={{ cursor: "pointer" }}>استان‌ها: {m && m.provinces !== "all" ? m.provinces.replace(/,/g, "، ") : "همهٔ ایران"}</summary>
          <label className="chk" style={{ margin: "10px 0" }}><input type="checkbox" name="allProvinces" defaultChecked={!m || m.provinces === "all"} /> همهٔ استان‌ها</label>
          <div className="row">
            {PROVINCES.map((p) => <label key={p} className="chk" style={{ fontSize: 13.5 }}><input type="checkbox" name="provinces" value={p} defaultChecked={sel.includes(p)} /> {p}</label>)}
          </div>
        </details>
        <div className="row">
          <label className="chk"><input type="checkbox" name="freeEligible" defaultChecked={m?.freeEligible ?? true} /> مشمول ارسال رایگان خریدهای بالای آستانه</label>
          <label className="chk"><input type="checkbox" name="isActive" defaultChecked={m?.isActive ?? true} /> فعال</label>
          <span className="sp" />
          <button className="btn">{m ? "ذخیره" : "افزودن"}</button>
        </div>
      </form>
    );
  };
  return (
    <>
      <div className="ad-top"><h1>روش‌های ارسال</h1></div>
      <p className="note" style={{ marginTop: -8 }}>آستانهٔ ارسال رایگان: {shop.freeShippingOver ? `${shop.freeShippingOver.toLocaleString("fa-IR")} تومان` : "خاموش"} (تنظیمات › خرید و سایز).</p>
      <Flash sp={await searchParams} />
      {list.map((m) => (
        <div key={m.id} className="box">
          <Form m={m} />
          <form action={remove.bind(null, m.id)} style={{ marginTop: 8 }}><Confirm text={`«${m.name}» حذف شود؟`} label="حذف" /></form>
        </div>
      ))}
      <div className="box"><h2>روش تازه</h2><Form /></div>
    </>
  );
}
