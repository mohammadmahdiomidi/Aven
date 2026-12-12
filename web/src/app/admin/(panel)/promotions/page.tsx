import { asc, desc, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { adminFor, requireAdmin } from "@/lib/admin";
import { logAdmin } from "@/lib/audit";
import { getDb, schema } from "@/lib/db";
import { toJalaliInput, toman } from "@/lib/format";
import { bool, int, intOrNull, jdate, str } from "@/lib/form";
import { clearCountdownCache } from "@/lib/promo-cache";
import { Flash, type SP } from "@/components/admin/Flash";
import { Confirm } from "@/components/admin/Confirm";

export const metadata = { title: "تخفیف خودکار" };

async function save(id: number | null, fd: FormData) {
  "use server";
  const a = await adminFor("marketing");
  const name = str(fd, "name", 80);
  if (!name) redirect("/admin/promotions?err=" + encodeURIComponent("نام تخفیف را وارد کنید (به مشتری نمایش داده می‌شود)."));
  const type = str(fd, "type") === "gift" ? "gift" : "percent";
  const data = {
    name,
    type,
    percent: Math.max(0, Math.min(90, int(fd, "percent"))),
    minQty: Math.max(0, int(fd, "minQty")),
    minSubtotal: Math.max(0, int(fd, "minSubtotal")),
    categoryId: intOrNull(fd, "categoryId"),
    giftVariantId: type === "gift" ? intOrNull(fd, "giftVariantId") : null,
    startsAt: jdate(fd, "startsAt"),
    endsAt: jdate(fd, "endsAt", !/\d:\d/.test(str(fd, "endsAt"))),
    countdown: bool(fd, "countdown"),
    isActive: bool(fd, "isActive"),
  };
  if (type === "percent" && !data.percent) redirect("/admin/promotions?err=" + encodeURIComponent("درصد تخفیف را وارد کنید."));
  if (type === "gift" && !data.giftVariantId) redirect("/admin/promotions?err=" + encodeURIComponent("محصول هدیه را انتخاب کنید."));
  const db = await getDb();
  if (id) await db.update(schema.promotions).set(data).where(eq(schema.promotions.id, id));
  else await db.insert(schema.promotions).values(data);
  clearCountdownCache();
  await logAdmin(a.id, "promotion.save", name);
  redirect("/admin/promotions?ok=1");
}
async function remove(id: number) {
  "use server";
  const a = await adminFor("marketing");
  const db = await getDb();
  await db.delete(schema.promotions).where(eq(schema.promotions.id, id));
  clearCountdownCache();
  await logAdmin(a.id, "promotion.delete", `promotion:${id}`);
  redirect("/admin/promotions?ok=" + encodeURIComponent("حذف شد."));
}

export default async function Promotions({ searchParams }: { searchParams: SP }) {
  await requireAdmin("marketing");
  const db = await getDb();
  const list = await db.select().from(schema.promotions).orderBy(desc(schema.promotions.id));
  const cats = await db.query.categories.findMany({ orderBy: [asc(schema.categories.sort)] });
  const vars = await db
    .select({ id: schema.variants.id, size: schema.variants.size, stock: schema.variants.stock, name: schema.products.name, color: schema.colors.name })
    .from(schema.variants)
    .innerJoin(schema.products, eq(schema.variants.productId, schema.products.id))
    .leftJoin(schema.colors, eq(schema.variants.colorId, schema.colors.id))
    .where(eq(schema.variants.isActive, true))
    .orderBy(asc(schema.products.name));
  const now = Date.now();
  const Form = ({ p }: { p?: (typeof list)[number] }) => (
    <form action={save.bind(null, p?.id ?? null)} style={{ display: "grid", gap: 12 }}>
      <div className="g3">
        <label className="f">نام (به مشتری نمایش داده می‌شود)<input className="in" name="name" defaultValue={p?.name} placeholder="خرید دو قطعه، ۱۰٪ تخفیف" required /></label>
        <label className="f">نوع<select className="in" name="type" defaultValue={p?.type ?? "percent"}><option value="percent">درصد تخفیف</option><option value="gift">هدیهٔ رایگان</option></select></label>
        <label className="f">درصد (برای نوع درصدی)<input className="in ltr" name="percent" defaultValue={p?.percent ?? ""} /></label>
      </div>
      <div className="g4">
        <label className="f">حداقل تعداد اقلام<input className="in ltr" name="minQty" defaultValue={p?.minQty ?? 0} /></label>
        <label className="f">حداقل مبلغ (تومان)<input className="in ltr" name="minSubtotal" defaultValue={p?.minSubtotal ?? 0} /></label>
        <label className="f">فقط برای دسته<select className="in" name="categoryId" defaultValue={p?.categoryId ?? ""}><option value="">همهٔ محصولات</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label className="f">محصول هدیه (برای نوع هدیه)<select className="in" name="giftVariantId" defaultValue={p?.giftVariantId ?? ""}><option value="">—</option>{vars.map((v) => <option key={v.id} value={v.id}>{[v.name, v.size, v.color].filter(Boolean).join(" · ")} ({v.stock.toLocaleString("fa-IR")})</option>)}</select></label>
      </div>
      <div className="g3">
        <label className="f">از (شمسی، اختیاری)<input className="in ltr" name="startsAt" defaultValue={toJalaliInput(p?.startsAt)} placeholder="1405/10/01 10:00" /></label>
        <label className="f">تا (اختیاری)<input className="in ltr" name="endsAt" defaultValue={toJalaliInput(p?.endsAt)} placeholder="1405/10/03 23:59" /></label>
        <div className="row" style={{ alignSelf: "end" }}>
          <label className="chk"><input type="checkbox" name="countdown" defaultChecked={p?.countdown} /> نوار شمارش معکوس</label>
          <label className="chk"><input type="checkbox" name="isActive" defaultChecked={p?.isActive ?? true} /> فعال</label>
        </div>
      </div>
      <div><button className="btn">{p ? "ذخیره" : "افزودن"}</button></div>
    </form>
  );
  return (
    <>
      <div className="ad-top"><h1>تخفیف خودکار</h1></div>
      <p className="note" style={{ marginTop: -8 }}>بدون کد، خودکار در سبد اعمال می‌شود. مثال‌ها: «خرید دو قطعه ۱۰٪» (درصدی، حداقل تعداد ۲)، «هدیهٔ رایگان برای خرید بالای ۲۰ میلیون» (هدیه، حداقل مبلغ)، «فروش ۴۸ ساعته ۲۰٪» (درصدی با تاریخ پایان و شمارش معکوس). از بین تخفیف‌های درصدی، بیشترین اعمال می‌شود؛ کد تخفیف روی مبلغ باقی‌مانده حساب می‌شود.</p>
      <Flash sp={await searchParams} />
      {list.map((p) => {
        const live = p.isActive && (!p.startsAt || p.startsAt.getTime() <= now) && (!p.endsAt || p.endsAt.getTime() > now);
        return (
          <details key={p.id} className="box">
            <summary className="row" style={{ cursor: "pointer" }}>
              <b>{p.name}</b>
              <span className={`pill ${live ? "on" : "off"}`}>{live ? "در حال اجرا" : p.isActive ? "خارج از بازه" : "خاموش"}</span>
              <span className="note">{p.type === "percent" ? `${p.percent.toLocaleString("fa-IR")}٪` : "هدیه"}{p.minQty ? ` · حداقل ${p.minQty.toLocaleString("fa-IR")} قلم` : ""}{p.minSubtotal ? ` · بالای ${toman(p.minSubtotal)}` : ""}</span>
            </summary>
            <div style={{ marginTop: 14 }}>
              <Form p={p} />
              <form action={remove.bind(null, p.id)} style={{ marginTop: 8 }}><Confirm text="این تخفیف حذف شود؟" label="حذف" /></form>
            </div>
          </details>
        );
      })}
      <div className="box"><h2>تخفیف تازه</h2><Form /></div>
    </>
  );
}
