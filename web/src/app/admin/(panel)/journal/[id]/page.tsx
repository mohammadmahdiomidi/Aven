import { asc, eq } from "drizzle-orm";
import { notFound, redirect } from "next/navigation";
import { adminFor, requireAdmin } from "@/lib/admin";
import { getDb, schema } from "@/lib/db";
import { slugify } from "@/lib/format";
import { ids, intOrNull, str } from "@/lib/form";
import { getMediaMap, imageUrl } from "@/lib/media";
import { cleanHtml } from "@/lib/sanitize";
import { logAdmin } from "@/lib/audit";
import { Flash, type SP } from "@/components/admin/Flash";
import { Confirm } from "@/components/admin/Confirm";
import { MediaSingle } from "@/components/admin/Media";
import { RichText } from "@/components/admin/RichText";
import { PickProducts } from "@/components/admin/Variants";

export const metadata = { title: "مقاله" };

async function save(id: number | null, fd: FormData) {
  "use server";
  const a = await adminFor("content");
  const db = await getDb();
  const title = str(fd, "title", 200);
  const back = `/admin/journal/${id ?? "new"}`;
  if (!title) redirect(`${back}?err=${encodeURIComponent("عنوان را وارد کنید.")}`);
  const slug = slugify(str(fd, "slug", 100) || title);
  const dup = await db.query.posts.findFirst({ where: eq(schema.posts.slug, slug) });
  if (dup && dup.id !== id) redirect(`${back}?err=${encodeURIComponent("این نامک تکراری است.")}`);
  const prev = id ? await db.query.posts.findFirst({ where: eq(schema.posts.id, id) }) : undefined;
  const status = str(fd, "status") === "published" ? "published" : "draft";
  const data = {
    title,
    slug,
    excerpt: str(fd, "excerpt", 400),
    coverId: intOrNull(fd, "coverId"),
    content: cleanHtml(str(fd, "content", 300000)),
    status,
    products: ids(fd, "products").slice(0, 8),
    seoDescription: str(fd, "seoDescription", 300),
    publishedAt: status === "published" ? (prev?.publishedAt ?? new Date()) : (prev?.publishedAt ?? null),
    updatedAt: new Date(),
  };
  let pid = id;
  if (pid) await db.update(schema.posts).set(data).where(eq(schema.posts.id, pid));
  else pid = (await db.insert(schema.posts).values(data).returning({ id: schema.posts.id }))[0].id;
  await logAdmin(a.id, "journal.save", `post:${pid}`, title);
  redirect(`/admin/journal/${pid}?ok=1`);
}
async function remove(id: number) {
  "use server";
  const a = await adminFor("content");
  const db = await getDb();
  await db.delete(schema.posts).where(eq(schema.posts.id, id));
  await logAdmin(a.id, "journal.delete", `post:${id}`);
  redirect("/admin/journal?ok=" + encodeURIComponent("حذف شد."));
}

export default async function PostEdit({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  await requireAdmin("content");
  const raw = (await params).id;
  const db = await getDb();
  const p = raw === "new" ? null : await db.query.posts.findFirst({ where: eq(schema.posts.id, Number(raw) || 0) });
  if (raw !== "new" && !p) notFound();
  const all = await db.select({ id: schema.products.id, name: schema.products.name }).from(schema.products).orderBy(asc(schema.products.name));
  const cover = p?.coverId ? (await getMediaMap([p.coverId])).get(p.coverId) : undefined;
  return (
    <>
      <div className="ad-top">
        <h1>{p?.title ?? "مقالهٔ تازه"}</h1>
        {p && (
          <div className="row">
            <a className="btn lt" href={`/journal/${p.slug}`} target="_blank" rel="noopener">دیدن ↗</a>
            <form action={remove.bind(null, p.id)}><Confirm text="این مقاله حذف شود؟" label="حذف" className="btn bad" /></form>
          </div>
        )}
      </div>
      <Flash sp={await searchParams} />
      <form action={save.bind(null, p?.id ?? null)}>
        <div className="cols">
          <div className="box" style={{ display: "grid", gap: 14 }}>
            <label className="f">عنوان<input className="in" name="title" defaultValue={p?.title} required placeholder="چه لباسی برای مهمانی عصر؟" /></label>
            <label className="f">خلاصه (زیر عنوان و در فهرست)<textarea className="in" name="excerpt" defaultValue={p?.excerpt} rows={2} /></label>
            <div className="f">متن<RichText name="content" initial={p?.content ?? ""} /></div>
          </div>
          <div>
            <div className="box" style={{ display: "grid", gap: 14 }}>
              <label className="f">وضعیت<select className="in" name="status" defaultValue={p?.status ?? "draft"}><option value="draft">پیش‌نویس</option><option value="published">منتشرشده</option></select></label>
              <label className="f">نامک نشانی<input className="in ltr" name="slug" defaultValue={p?.slug} placeholder="party-dress-guide" /></label>
              <div className="f">عکس کاور<MediaSingle name="coverId" accept="image/*" label="انتخاب عکس" initial={cover ? { id: cover.id, kind: cover.kind, name: cover.originalName, url: imageUrl(cover, 400) } : null} /></div>
              <label className="f">توضیح گوگل<textarea className="in" name="seoDescription" defaultValue={p?.seoDescription} rows={2} /></label>
            </div>
            <div className="box"><h2>محصولات زیر مقاله</h2><PickProducts name="products" all={all} initial={p?.products ?? []} /></div>
          </div>
        </div>
        <div className="sticky-save"><button className="btn">ذخیره</button><a className="btn lt" href="/admin/journal">بازگشت</a></div>
      </form>
    </>
  );
}
