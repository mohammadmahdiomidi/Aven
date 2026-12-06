import { asc, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { adminFor, requireAdmin } from "@/lib/admin";
import { getDb, schema } from "@/lib/db";
import { slugify } from "@/lib/format";
import { int, str } from "@/lib/form";
import { Flash, type SP } from "@/components/admin/Flash";
import { Confirm } from "@/components/admin/Confirm";

export const metadata = { title: "رنگ‌ها" };

async function save(id: number | null, fd: FormData) {
  "use server";
  await adminFor("catalog");
  const db = await getDb();
  const name = str(fd, "name", 40);
  const hex = /^#[0-9a-fA-F]{6}$/.test(str(fd, "hex")) ? str(fd, "hex") : "#000000";
  if (!name) redirect("/admin/colors?err=" + encodeURIComponent("نام رنگ را وارد کنید."));
  const data = { name, hex, sort: int(fd, "sort"), slug: slugify(str(fd, "slug", 40) || name) || `c${Date.now()}` };
  const dup = await db.query.colors.findFirst({ where: eq(schema.colors.slug, data.slug) });
  if (dup && dup.id !== id) data.slug = `${data.slug}-${Date.now().toString(36)}`;
  if (id) await db.update(schema.colors).set(data).where(eq(schema.colors.id, id));
  else await db.insert(schema.colors).values(data);
  redirect("/admin/colors?ok=1");
}
async function remove(id: number) {
  "use server";
  await adminFor("catalog");
  const db = await getDb();
  await db.delete(schema.colors).where(eq(schema.colors.id, id));
  redirect("/admin/colors?ok=" + encodeURIComponent("حذف شد."));
}

export default async function Colors({ searchParams }: { searchParams: SP }) {
  await requireAdmin("catalog");
  const db = await getDb();
  const list = await db.query.colors.findMany({ orderBy: [asc(schema.colors.sort), asc(schema.colors.id)] });
  return (
    <>
      <div className="ad-top"><h1>رنگ‌ها</h1></div>
      <Flash sp={await searchParams} />
      <div className="box">
        {list.map((c) => (
          <div key={c.id} className="row" style={{ borderBottom: "1px solid var(--line)", padding: "8px 0" }}>
            <form action={save.bind(null, c.id)} className="row" style={{ flex: 1 }}>
              <input type="color" name="hex" defaultValue={c.hex} style={{ width: 44, height: 36, border: 0, background: "none" }} />
              <input className="in" name="name" defaultValue={c.name} style={{ maxWidth: 180 }} />
              <input className="in ltr" name="slug" defaultValue={c.slug} style={{ maxWidth: 140 }} />
              <input className="in ltr" name="sort" defaultValue={c.sort} style={{ maxWidth: 70 }} title="ترتیب" />
              <button className="btn lt sm">ذخیره</button>
            </form>
            <form action={remove.bind(null, c.id)}><Confirm text={`رنگ «${c.name}» حذف شود؟ (تنوع‌های این رنگ بدون رنگ می‌شوند)`} label="حذف" /></form>
          </div>
        ))}
        <form action={save.bind(null, null)} className="row" style={{ paddingTop: 12 }}>
          <input type="color" name="hex" defaultValue="#1A1A1A" style={{ width: 44, height: 36, border: 0, background: "none" }} />
          <input className="in" name="name" placeholder="نام رنگ (مثل مشکی)" style={{ maxWidth: 180 }} required />
          <input className="in ltr" name="slug" placeholder="black" style={{ maxWidth: 140 }} />
          <input className="in ltr" name="sort" defaultValue={list.length} style={{ maxWidth: 70 }} />
          <button className="btn sm">افزودن</button>
        </form>
      </div>
    </>
  );
}
