import { asc, eq, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { adminFor, requireAdmin } from "@/lib/admin";
import { getDb, schema } from "@/lib/db";
import { slugify } from "@/lib/format";
import { bool, int, intOrNull, str } from "@/lib/form";
import { getMediaMap, imageUrl } from "@/lib/media";
import { CAT_ICONS, CatIcon } from "@/components/Icons";
import { Flash, type SP } from "@/components/admin/Flash";
import { Confirm } from "@/components/admin/Confirm";
import { MediaSingle } from "@/components/admin/Media";

export const metadata = { title: "دسته‌ها" };
const ICON_FA: Record<string, string> = { new: "تازه‌ها", party: "مجلسی", daily: "روزمره", acc: "اکسسوری", care: "مراقبت" };

async function save(id: number | null, fd: FormData) {
  "use server";
  await adminFor("catalog");
  const db = await getDb();
  const name = str(fd, "name", 80);
  if (!name) redirect("/admin/categories?err=" + encodeURIComponent("نام دسته را وارد کنید."));
  const slug = slugify(str(fd, "slug", 80) || name);
  const dup = await db.query.categories.findFirst({ where: eq(schema.categories.slug, slug) });
  if (dup && dup.id !== id) redirect("/admin/categories?err=" + encodeURIComponent("این نامک تکراری است."));
  const icon = str(fd, "icon");
  const data = {
    name,
    slug,
    description: str(fd, "description", 600),
    icon: CAT_ICONS.includes(icon) ? icon : "party",
    bannerId: intOrNull(fd, "bannerId"),
    sort: int(fd, "sort"),
    isActive: bool(fd, "isActive"),
    seoTitle: str(fd, "seoTitle", 200),
    seoDescription: str(fd, "seoDescription", 400),
  };
  if (id) await db.update(schema.categories).set(data).where(eq(schema.categories.id, id));
  else await db.insert(schema.categories).values(data);
  redirect("/admin/categories?ok=1");
}

async function remove(id: number) {
  "use server";
  await adminFor("catalog");
  const db = await getDb();
  await db.delete(schema.categories).where(eq(schema.categories.id, id));
  redirect("/admin/categories?ok=" + encodeURIComponent("حذف شد؛ محصولاتش بدون دسته شدند."));
}

export default async function Categories({ searchParams }: { searchParams: SP }) {
  await requireAdmin("catalog");
  const sp = await searchParams;
  const db = await getDb();
  const cats = await db
    .select({ c: schema.categories, n: sql<number>`(select count(*)::int from ${schema.products} p where p.category_id = "categories"."id")` })
    .from(schema.categories)
    .orderBy(asc(schema.categories.sort), asc(schema.categories.id));
  const m = await getMediaMap(cats.map((x) => x.c.bannerId));
  const Form = ({ c }: { c?: (typeof cats)[number]["c"] }) => {
    const b = c?.bannerId ? m.get(c.bannerId) : undefined;
    return (
      <form action={save.bind(null, c?.id ?? null)} style={{ display: "grid", gap: 12 }}>
        <div className="g3">
          <label className="f">نام<input className="in" name="name" defaultValue={c?.name} required /></label>
          <label className="f">نامک نشانی (/c/…)<input className="in ltr" name="slug" defaultValue={c?.slug} placeholder="party" /></label>
          <label className="f">ترتیب<input className="in ltr" name="sort" defaultValue={c?.sort ?? 0} /></label>
        </div>
        <label className="f">توضیح بالای صفحهٔ دسته<textarea className="in" name="description" defaultValue={c?.description} rows={2} /></label>
        <div className="g2">
          <div className="f">آیکون دایرهٔ صفحهٔ اول
            <div className="row">
              {CAT_ICONS.map((i) => (
                <label key={i} className="chk" title={ICON_FA[i] ?? i} style={{ border: "1px solid var(--line)", borderRadius: 8, padding: "4px 8px" }}>
                  <input type="radio" name="icon" value={i} defaultChecked={(c?.icon ?? "party") === i} />
                  <span className="cat-ic"><CatIcon name={i} /></span>
                </label>
              ))}
            </div>
          </div>
          <div className="f">بنر صفحهٔ دسته (اختیاری)<MediaSingle name="bannerId" accept="image/*" label="انتخاب عکس" initial={b ? { id: b.id, kind: b.kind, name: b.originalName, url: imageUrl(b, 400) } : null} /></div>
        </div>
        <div className="g2">
          <label className="f">عنوان گوگل<input className="in" name="seoTitle" defaultValue={c?.seoTitle} /></label>
          <label className="f">توضیح گوگل<input className="in" name="seoDescription" defaultValue={c?.seoDescription} /></label>
        </div>
        <div className="row">
          <label className="chk"><input type="checkbox" name="isActive" defaultChecked={c?.isActive ?? true} /> فعال</label>
          <span className="sp" />
          <button className="btn">{c ? "ذخیره" : "افزودن دسته"}</button>
        </div>
      </form>
    );
  };
  return (
    <>
      <div className="ad-top"><h1>دسته‌ها</h1></div>
      <Flash sp={sp} />
      {cats.map(({ c, n }) => (
        <details key={c.id} className="box">
          <summary className="row" style={{ cursor: "pointer" }}>
            <b>{c.name}</b> <span className="note ltr">/c/{c.slug}</span> <span className="note">{n.toLocaleString("fa-IR")} محصول</span>
            {!c.isActive && <span className="pill off">غیرفعال</span>}
          </summary>
          <div style={{ marginTop: 14 }}>
            <Form c={c} />
            <form action={remove.bind(null, c.id)} style={{ marginTop: 8 }}><Confirm text={`دستهٔ «${c.name}» حذف شود؟`} label="حذف دسته" /></form>
          </div>
        </details>
      ))}
      <div className="box"><h2>دستهٔ تازه</h2><Form /></div>
    </>
  );
}
