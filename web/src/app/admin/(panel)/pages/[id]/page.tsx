import { eq } from "drizzle-orm";
import { notFound, redirect } from "next/navigation";
import { adminFor, requireAdmin } from "@/lib/admin";
import { getDb, schema } from "@/lib/db";
import { slugify } from "@/lib/format";
import { str } from "@/lib/form";
import { cleanHtml } from "@/lib/sanitize";
import { Flash, type SP } from "@/components/admin/Flash";
import { Confirm } from "@/components/admin/Confirm";
import { RichText } from "@/components/admin/RichText";

export const metadata = { title: "برگه" };

async function save(id: number | null, fd: FormData) {
  "use server";
  await adminFor("content");
  const db = await getDb();
  const title = str(fd, "title", 200);
  const back = `/admin/pages/${id ?? "new"}`;
  if (!title) redirect(`${back}?err=${encodeURIComponent("عنوان را وارد کنید.")}`);
  const slug = slugify(str(fd, "slug", 80) || title);
  const dup = await db.query.pages.findFirst({ where: eq(schema.pages.slug, slug) });
  if (dup && dup.id !== id) redirect(`${back}?err=${encodeURIComponent("این نامک تکراری است.")}`);
  const data = {
    title,
    slug,
    content: cleanHtml(str(fd, "content", 200000)),
    status: str(fd, "status") === "published" ? "published" : "draft",
    seoDescription: str(fd, "seoDescription", 400),
    updatedAt: new Date(),
  };
  let pid = id;
  if (pid) await db.update(schema.pages).set(data).where(eq(schema.pages.id, pid));
  else pid = (await db.insert(schema.pages).values(data).returning({ id: schema.pages.id }))[0].id;
  redirect(`/admin/pages/${pid}?ok=1`);
}
async function remove(id: number) {
  "use server";
  await adminFor("content");
  const db = await getDb();
  await db.delete(schema.pages).where(eq(schema.pages.id, id));
  redirect("/admin/pages?ok=" + encodeURIComponent("حذف شد."));
}

export default async function PageEdit({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  await requireAdmin("content");
  const raw = (await params).id;
  const db = await getDb();
  const p = raw === "new" ? null : await db.query.pages.findFirst({ where: eq(schema.pages.id, Number(raw) || 0) });
  if (raw !== "new" && !p) notFound();
  return (
    <>
      <div className="ad-top">
        <h1>{p?.title ?? "برگهٔ تازه"}</h1>
        {p && (
          <div className="row">
            <a className="btn lt" href={`/pages/${p.slug}`} target="_blank" rel="noopener">دیدن ↗</a>
            <form action={remove.bind(null, p.id)}><Confirm text="این برگه حذف شود؟" label="حذف" className="btn bad" /></form>
          </div>
        )}
      </div>
      <Flash sp={await searchParams} />
      <form action={save.bind(null, p?.id ?? null)}>
        <div className="box" style={{ display: "grid", gap: 14 }}>
          <div className="g3">
            <label className="f">عنوان<input className="in" name="title" defaultValue={p?.title} required /></label>
            <label className="f">نامک نشانی (/pages/…)<input className="in ltr" name="slug" defaultValue={p?.slug} placeholder="about" /></label>
            <label className="f">وضعیت
              <select className="in" name="status" defaultValue={p?.status ?? "draft"}>
                <option value="draft">پیش‌نویس</option>
                <option value="published">منتشرشده</option>
              </select>
            </label>
          </div>
          <div className="f">متن<RichText name="content" initial={p?.content ?? ""} /></div>
          <label className="f">توضیح گوگل<input className="in" name="seoDescription" defaultValue={p?.seoDescription} /></label>
        </div>
        <div className="sticky-save"><button className="btn">ذخیره</button><a className="btn lt" href="/admin/pages">بازگشت</a></div>
      </form>
    </>
  );
}
