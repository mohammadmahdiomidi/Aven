import { asc, eq, ne } from "drizzle-orm";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin";
import { getDb, schema } from "@/lib/db";
import { getMediaMap, imageUrl, mediaUrl, type MediaRow } from "@/lib/media";
import { getSetting } from "@/lib/settings";
import { toJalaliInput } from "@/lib/format";
import { Flash, type SP } from "@/components/admin/Flash";
import { Confirm } from "@/components/admin/Confirm";
import { MediaMulti, MediaSingle } from "@/components/admin/Media";
import { RichText } from "@/components/admin/RichText";
import { Measurements, PickProducts, Variants } from "@/components/admin/Variants";
import { deleteProduct, duplicateProduct, saveProduct } from "../actions";

export const metadata = { title: "محصول" };

const item = (m: MediaRow | undefined) => (m ? { id: m.id, kind: m.kind, name: m.originalName, url: m.kind === "image" ? imageUrl(m, 400) : mediaUrl(m.path) } : null);

export default async function ProductEdit({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  await requireAdmin("catalog");
  const raw = (await params).id;
  const db = await getDb();
  const isNew = raw === "new";
  const p = isNew ? null : await db.query.products.findFirst({ where: eq(schema.products.id, Number(raw) || 0) });
  if (!isNew && !p) notFound();
  const vars = p ? await db.query.variants.findMany({ where: eq(schema.variants.productId, p.id), orderBy: [asc(schema.variants.id)] }) : [];
  const loyalty = await getSetting("loyalty");
  const [cats, colors, shop] = await Promise.all([
    db.query.categories.findMany({ orderBy: [asc(schema.categories.sort)] }),
    db.query.colors.findMany({ orderBy: [asc(schema.colors.sort)] }),
    getSetting("shop"),
  ]);
  const all = await db.select({ id: schema.products.id, name: schema.products.name }).from(schema.products).where(p ? ne(schema.products.id, p.id) : undefined);
  const m = await getMediaMap(p ? [...p.images, ...p.spin, ...p.detailImages, p.videoId, p.modelId, p.modelIosId] : []);
  const list = (ids: number[]) => ids.map((i) => item(m.get(i))).filter((x): x is NonNullable<typeof x> => !!x);
  const save = saveProduct.bind(null, p?.id ?? null);

  return (
    <>
      <div className="ad-top">
        <h1>{p ? p.name : "محصول تازه"}</h1>
        {p && (
          <div className="row">
            <a className="btn lt" href={`/p/${p.slug}`} target="_blank" rel="noopener">{p.status === "active" ? "دیدن در سایت ↗" : "پیش‌نمایش ↗"}</a>
            <form action={duplicateProduct.bind(null, p.id)}><button className="btn lt">کپی</button></form>
            <form action={deleteProduct.bind(null, p.id)}><Confirm text="این محصول حذف شود؟" label="حذف" className="btn bad" /></form>
          </div>
        )}
      </div>
      <Flash sp={await searchParams} />
      <form action={save}>
        <div className="cols">
          <div>
            <div className="box" style={{ display: "grid", gap: 14 }}>
              <label className="f">نام محصول<input className="in" name="name" defaultValue={p?.name} required /></label>
              <label className="f">توضیح کوتاه (زیر نام، و در نتیجهٔ گوگل)<textarea className="in" name="shortDescription" defaultValue={p?.shortDescription} rows={2} /></label>
              <div className="f">توضیحات کامل<RichText name="description" initial={p?.description ?? ""} /></div>
              <label className="f">جنس و نگهداری<textarea className="in" name="care" defaultValue={p?.care} rows={3} /><span className="h">هر خط یک مورد</span></label>
            </div>
            <div className="box">
              <h2>عکس‌ها</h2>
              <p className="note" style={{ marginTop: -6 }}>اولی عکس اصلی است و دومی هنگام نگه داشتن نشانگر روی کارت نمایش داده می‌شود. نسبت ۴ به ۵، حداقل ۱۶۰۰ پیکسل عرض.</p>
              <MediaMulti name="images" initial={list(p?.images ?? [])} />
            </div>
            <div className="box" style={{ display: "grid", gap: 14 }}>
              <h2 style={{ margin: 0 }}>سایز و اعتماد (برای خرید آنلاین)</h2>
              <label className="f">مدل در عکس<input className="in" name="modelInfo" defaultValue={p?.modelInfo} placeholder="مدل: قد ۱۷۲ سانتی‌متر، سایز M پوشیده است" /><span className="h">کنار سایزها نمایش داده می‌شود؛ بیشترین کمک به انتخاب سایز.</span></label>
              <div className="g2">
                <label className="f">جنس پارچه (کوتاه)<input className="in" name="fabric" defaultValue={p?.fabric} placeholder="ساتن ابریشم" /><span className="h">کنار قیمت و در فیلتر «جنس»</span></label>
                <label className="f">فرم و حس پوشیدن<input className="in" name="fit" defaultValue={p?.fit} placeholder="خوش‌فرم، کمی آزاد در کمر" /></label>
              </div>
              <label className="f">نمای سه‌بعدی (بدون فایل؛ رنگ از رنگ‌های محصول)
                <select className="in" name="look3d" defaultValue={p?.look3d ?? ""}>
                  <option value="">ندارد</option>
                  {[["vest", "جلیقه پپلوم"], ["peplum", "کت/تاپ پپلوم آستین پفی"], ["jacket", "کت آستین‌بلند"]].flatMap(([sv, sl]) =>
                    [["tweed", "تویید"], ["crepe", "کرپ"], ["sequin", "تویید پولکی"]].map(([fv, fl]) => <option key={`${sv}:${fv}`} value={`${sv}:${fv}`}>{`${sl} — ${fl}`}</option>),
                  )}
                </select>
                <span className="h">اگر مدل GLB بگذارید، آن نشان داده می‌شود</span>
              </label>
              <label className="f">تولید محدود (تعداد کل دوخته‌شده)<input className="in ltr" name="edition" inputMode="numeric" defaultValue={p?.edition ?? ""} placeholder="مثلاً 20" /><span className="h">اگر پر شود: «تولید محدود: ۲۰ عدد» در صفحهٔ محصول. خالی = نمایش نده.</span></label>
              {shop.occasions.length > 0 && (
                <div className="f">مناسبت‌ها
                  <div style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
                    {shop.occasions.map((o) => (
                      <label key={o} style={{ display: "flex", gap: 6, alignItems: "center" }}><input type="checkbox" name="occasions" value={o} defaultChecked={p?.occasions.includes(o)} /> {o}</label>
                    ))}
                  </div>
                  <span className="h">برای کاشی‌های «خرید بر اساس مناسبت» و فیلتر فروشگاه</span>
                </div>
              )}
              <div className="f">اندازهٔ خود لباس<Measurements sizes={shop.sizes} initial={(p?.measurements ?? []) as never} /></div>
              <div className="f">عکس‌های نزدیک پارچه و دوخت <span className="h">بخش جدا «جزئیات پارچه و دوخت» در صفحهٔ محصول</span>
                <MediaMulti name="detailImages" initial={list(p?.detailImages ?? [])} label="افزودن عکس جزئیات" />
              </div>
            </div>
            <div className="box" style={{ display: "grid", gap: 14 }}>
              <h2 style={{ margin: 0 }}>نمایش ۳۶۰°، فیلم و سه‌بعدی (اختیاری)</h2>
              <div className="f">فریم‌های چرخش ۳۶۰° <span className="h">۲۴ تا ۷۲ عکس از دور لباس؛ به ترتیب نام فایل مرتب می‌شوند (01.jpg، 02.jpg، …)</span>
                <MediaMulti name="spin" initial={list(p?.spin ?? [])} sortByName label="افزودن فریم‌ها" />
              </div>
              <div className="f">فیلم کوتاه (۱۰ تا ۱۵ ثانیه، MP4، بی‌صدا)<MediaSingle name="videoId" initial={item(p?.videoId ? m.get(p.videoId) : undefined)} accept="video/mp4,video/webm" label="انتخاب فیلم" /></div>
              <div className="g2">
                <div className="f">مدل سه‌بعدی (GLB)<MediaSingle name="modelId" initial={item(p?.modelId ? m.get(p.modelId) : undefined)} accept=".glb" label="انتخاب GLB" /></div>
                <div className="f">مدل آیفون برای «دیدن در اتاق» (USDZ، اختیاری)<MediaSingle name="modelIosId" initial={item(p?.modelIosId ? m.get(p.modelIosId) : undefined)} accept=".usdz" label="انتخاب USDZ" /></div>
              </div>
            </div>
            <div className="box">
              <h2>سایز، رنگ و موجودی</h2>
              <Variants
                sizes={shop.sizes}
                colors={colors.map((c) => ({ id: c.id, name: c.name, hex: c.hex }))}
                hasSizes={p?.hasSizes ?? true}
                initial={vars.map((v) => ({ size: v.size, colorId: v.colorId, sku: v.sku, stock: v.stock, price: v.price, isActive: v.isActive }))}
              />
              <p className="note">وقتی موجودی تنوعی از صفر بیشتر شود، به کسانی که «خبرم کن» زده‌اند پیامک می‌رود.</p>
            </div>
          </div>
          <div>
            <div className="box" style={{ display: "grid", gap: 14 }}>
              <label className="f">وضعیت
                <select className="in" name="status" defaultValue={p?.status ?? "draft"}>
                  <option value="draft">پیش‌نویس (در سایت دیده نمی‌شود)</option>
                  <option value="active">فعال</option>
                  <option value="archived">بایگانی</option>
                </select>
              </label>
              <label className="f">قیمت (تومان)<input className="in ltr" name="price" inputMode="numeric" defaultValue={p?.price} required /></label>
              <label className="f">قیمت قبل از تخفیف (اختیاری)<input className="in ltr" name="compareAtPrice" inputMode="numeric" defaultValue={p?.compareAtPrice ?? ""} /><span className="h">اگر پر شود، قیمت خط‌خورده و برچسب «فروش ویژه» نمایش داده می‌شود.</span></label>
              <label className="f">دسته
                <select className="in" name="categoryId" defaultValue={p?.categoryId ?? ""}>
                  <option value="">بدون دسته</option>
                  {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </label>
              <label className="chk"><input type="checkbox" name="isNew" defaultChecked={p?.isNew} /> برچسب «جدید» (حتی پس از گذشت زمان)</label>
              <label className="f">ترتیب نمایش (کوچک‌تر = جلوتر)<input className="in ltr" name="sort" defaultValue={p?.sort ?? 0} /></label>
            </div>
            <div className="box" style={{ display: "grid", gap: 12 }}>
              <h2 style={{ margin: 0 }}>فروش خصوصی (اختیاری)</h2>
              <label className="f">فقط برای اعضای ویژه تا تاریخ (شمسی)<input className="in ltr" name="exclusiveUntil" defaultValue={toJalaliInput(p?.exclusiveUntil, true)} placeholder="1405/10/01 20:00" /><span className="h">خالی = برای همه. پس از این زمان خودکار برای همه دیده می‌شود.</span></label>
              <label className="f">حداقل سطح باشگاه
                <select className="in" name="exclusiveTier" defaultValue={p?.exclusiveTier ?? ""}>
                  <option value="">فقط با لینک دسترسی (تنظیمات › فروش خصوصی)</option>
                  {[...loyalty.tiers].sort((a, b) => a.min - b.min).map((t) => <option key={t.key} value={t.key}>{t.name} و بالاتر (یا با لینک)</option>)}
                </select>
              </label>
            </div>
            <div className="box">
              <h2>تکمیل استایل</h2>
              <PickProducts name="related" all={all} initial={p?.related ?? []} />
            </div>
            <div className="box" style={{ display: "grid", gap: 14 }}>
              <h2 style={{ margin: 0 }}>نشانی و سئو</h2>
              <label className="f">نامک نشانی<input className="in ltr" name="slug" defaultValue={p?.slug} placeholder="خودکار از نام" /></label>
              <label className="f">عنوان گوگل<input className="in" name="seoTitle" defaultValue={p?.seoTitle} placeholder="خالی = نام محصول" /></label>
              <label className="f">توضیح گوگل<textarea className="in" name="seoDescription" defaultValue={p?.seoDescription} rows={2} /></label>
            </div>
          </div>
        </div>
        <div className="sticky-save"><button className="btn">ذخیرهٔ محصول</button><a className="btn lt" href="/admin/products">بازگشت</a></div>
      </form>
    </>
  );
}
