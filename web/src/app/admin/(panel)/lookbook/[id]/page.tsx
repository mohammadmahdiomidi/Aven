import { asc, eq } from "drizzle-orm";
import { notFound, redirect } from "next/navigation";
import { adminFor, requireAdmin } from "@/lib/admin";
import { getDb, schema } from "@/lib/db";
import { slugify } from "@/lib/format";
import { int, str } from "@/lib/form";
import { getMediaMap, imageUrl } from "@/lib/media";
import type { LookImage } from "@/lib/db/schema";
import { Flash, type SP } from "@/components/admin/Flash";
import { Confirm } from "@/components/admin/Confirm";
import { LookEditor } from "@/components/admin/LookEditor";

export const metadata = { title: "لوک" };

async function save(id: number | null, fd: FormData) {
  "use server";
  await adminFor("content");
  const db = await getDb();
  const title = str(fd, "title", 120);
  const back = `/admin/lookbook/${id ?? "new"}`;
  if (!title) redirect(`${back}?err=${encodeURIComponent("عنوان را وارد کنید.")}`);
  const slug = slugify(str(fd, "slug", 80) || title);
  const dup = await db.query.looks.findFirst({ where: eq(schema.looks.slug, slug) });
  if (dup && dup.id !== id) redirect(`${back}?err=${encodeURIComponent("این نامک تکراری است.")}`);
  let images: LookImage[] = [];
  try {
    images = (JSON.parse(String(fd.get("images") || "[]")) as LookImage[])
      .slice(0, 40)
      .map((m) => ({
        mediaId: Number(m.mediaId),
        spots: (m.spots || []).slice(0, 12).map((s) => ({ x: Math.max(0, Math.min(100, Number(s.x))), y: Math.max(0, Math.min(100, Number(s.y))), productId: Number(s.productId) })).filter((s) => s.productId > 0),
      }))
      .filter((m) => m.mediaId > 0);
  } catch {}
  const data = { title, slug, subtitle: str(fd, "subtitle", 160), description: str(fd, "description", 2000), status: str(fd, "status") === "published" ? "published" : "draft", sort: int(fd, "sort"), images };
  let lid = id;
  if (lid) await db.update(schema.looks).set(data).where(eq(schema.looks.id, lid));
  else lid = (await db.insert(schema.looks).values(data).returning({ id: schema.looks.id }))[0].id;
  redirect(`/admin/lookbook/${lid}?ok=1`);
}
async function remove(id: number) {
  "use server";
  await adminFor("content");
  const db = await getDb();
  await db.delete(schema.looks).where(eq(schema.looks.id, id));
  redirect("/admin/lookbook?ok=" + encodeURIComponent("حذف شد."));
}

export default async function LookEdit({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  await requireAdmin("content");
  const raw = (await params).id;
  const db = await getDb();
  const l = raw === "new" ? null : await db.query.looks.findFirst({ where: eq(schema.looks.id, Number(raw) || 0) });
  if (raw !== "new" && !l) notFound();
  const products = await db.select({ id: schema.products.id, name: schema.products.name }).from(schema.products).where(eq(schema.products.status, "active")).orderBy(asc(schema.products.name));
  const m = await getMediaMap(l?.images.map((i) => i.mediaId) ?? []);
  return (
    <>
      <div className="ad-top">
        <h1>{l?.title ?? "لوک تازه"}</h1>
        {l && (
          <div className="row">
            <a className="btn lt" href={`/lookbook/${l.slug}`} target="_blank" rel="noopener">دیدن ↗</a>
            <form action={remove.bind(null, l.id)}><Confirm text="این لوک حذف شود؟" label="حذف" className="btn bad" /></form>
          </div>
        )}
      </div>
      <Flash sp={await searchParams} />
      <form action={save.bind(null, l?.id ?? null)}>
        <div className="box" style={{ display: "grid", gap: 12 }}>
          <div className="g3">
            <label className="f">عنوان<input className="in" name="title" defaultValue={l?.title} required placeholder="شب‌های زمستان" /></label>
            <label className="f">زیرعنوان (انگلیسی یا فارسی)<input className="in" name="subtitle" defaultValue={l?.subtitle} placeholder="Winter Nights 1405" /></label>
            <label className="f">نامک نشانی<input className="in ltr" name="slug" defaultValue={l?.slug} placeholder="winter-nights" /></label>
          </div>
          <label className="f">متن<textarea className="in" name="description" defaultValue={l?.description} rows={3} /></label>
          <div className="g3">
            <label className="f">وضعیت<select className="in" name="status" defaultValue={l?.status ?? "draft"}><option value="draft">پیش‌نویس</option><option value="published">منتشرشده</option></select></label>
            <label className="f">ترتیب<input className="in ltr" name="sort" defaultValue={l?.sort ?? 0} /></label>
          </div>
        </div>
        <div className="box">
          <LookEditor products={products} initial={(l?.images ?? []).map((i) => ({ mediaId: i.mediaId, url: imageUrl(m.get(i.mediaId), 800), spots: i.spots }))} />
        </div>
        <div className="sticky-save"><button className="btn">ذخیره</button><a className="btn lt" href="/admin/lookbook">بازگشت</a></div>
      </form>
    </>
  );
}
