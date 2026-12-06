import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { getAdmin } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { cleanHtml } from "@/lib/sanitize";
import { getSetting } from "@/lib/settings";
import { fa } from "@/lib/format";

export const dynamic = "force-dynamic";

async function load(slug: string) {
  const db = await getDb();
  const admin = await getAdmin();
  return db.query.pages.findFirst({ where: admin ? eq(schema.pages.slug, slug) : and(eq(schema.pages.slug, slug), eq(schema.pages.status, "published")) });
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const p = await load(decodeURIComponent((await params).slug));
  return p ? { title: p.title, description: p.seoDescription } : {};
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const slug = decodeURIComponent((await params).slug);
  const p = await load(slug);
  if (!p) notFound();
  const [store, shop] = await Promise.all([getSetting("store"), getSetting("shop")]);
  return (
    <div className="w band">
      {p.status !== "published" && <p className="note">پیش‌نویس — فقط مدیر این صفحه را می‌بیند.</p>}
      <h1 className="page-title">{p.title}</h1>
      <div className="prose" dangerouslySetInnerHTML={{ __html: cleanHtml(p.content) }} />
      {slug === "size-guide" && (
        <div className="scroll" style={{ maxWidth: 640, marginTop: 24 }}>
          <table className="table">
            <thead><tr><th>سایز</th><th className="num">دور سینه</th><th className="num">دور کمر</th><th className="num">دور باسن</th></tr></thead>
            <tbody>{shop.sizeTable.map((r) => <tr key={r.size}><td>{r.size}</td><td className="num">{fa(r.b[0])}–{fa(r.b[1])}</td><td className="num">{fa(r.w[0])}–{fa(r.w[1])}</td><td className="num">{fa(r.hp[0])}–{fa(r.hp[1])}</td></tr>)}</tbody>
          </table>
          <p className="note">{shop.sizeNote}</p>
        </div>
      )}
      {slug === "contact" && (
        <ul className="prose" style={{ marginTop: 24 }}>
          {store.phone && <li>تلفن: <a className="ltr" href={`tel:${store.phone.replace(/[^0-9+]/g, "")}`}>{store.phone}</a></li>}
          {store.instagram && <li>اینستاگرام: <a className="ltr" href={`https://instagram.com/${store.instagram}`}>@{store.instagram}</a></li>}
          {store.email && <li>ایمیل: <a className="ltr" href={`mailto:${store.email}`}>{store.email}</a></li>}
          {store.hours && <li>ساعت پاسخ‌گویی: {store.hours}</li>}
          {store.address && <li style={{ whiteSpace: "pre-line" }}>نشانی: {store.address}</li>}
        </ul>
      )}
    </div>
  );
}
