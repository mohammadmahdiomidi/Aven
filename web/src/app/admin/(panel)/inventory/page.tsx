import { and, asc, eq, ilike, inArray, sql } from "drizzle-orm";
import { logAdmin } from "@/lib/audit";
import { redirect } from "next/navigation";
import { adminFor, requireAdmin } from "@/lib/admin";
import { getDb, schema } from "@/lib/db";
import { parseNonNegInt } from "@/lib/format";
import { getSetting } from "@/lib/settings";
import { notifyRestock } from "@/lib/orders";
import { Flash, type SP } from "@/components/admin/Flash";

export const metadata = { title: "موجودی" };

/** ذخیرهٔ همهٔ موجودی‌های تغییر کرده یکجا. نام فیلدها: s<variantId> */
async function saveStock(fd: FormData) {
  "use server";
  const me = await adminFor("catalog");
  const db = await getDb();
  const changes = [...fd.entries()]
    .filter(([k]) => /^s\d+$/.test(k))
    .map(([k, v]) => ({ id: Number(k.slice(1)), stock: parseNonNegInt(v, 0) }));
  if (!changes.length) redirect("/admin/inventory");
  const cur = await db.select({ id: schema.variants.id, stock: schema.variants.stock }).from(schema.variants).where(inArray(schema.variants.id, changes.map((c) => c.id)));
  let n = 0;
  let sms = 0;
  for (const c of changes) {
    const old = cur.find((x) => x.id === c.id);
    if (!old || old.stock === c.stock) continue;
    await db.update(schema.variants).set({ stock: c.stock }).where(eq(schema.variants.id, c.id));
    n++;
    await logAdmin(me.id, "stock.update", `variant:${c.id}`, `${old.stock} → ${c.stock}`);
    if (old.stock <= 0 && c.stock > 0) sms += await notifyRestock(c.id);
  }
  const back = String(fd.get("back") || "/admin/inventory");
  const sep = back.includes("?") ? "&" : "?";
  redirect(`${back.startsWith("/admin/inventory") ? back : "/admin/inventory"}${sep}ok=${encodeURIComponent(`${n.toLocaleString("fa-IR")} مورد به‌روز شد${sms ? `؛ ${sms.toLocaleString("fa-IR")} پیامک «موجود شد» ارسال شد` : ""}.`)}`);
}

export default async function Inventory({ searchParams }: { searchParams: SP }) {
  await requireAdmin("catalog");
  const sp = await searchParams;
  const shop = await getSetting("shop");
  const db = await getDb();
  const where = [eq(schema.variants.isActive, true), sql`${schema.products.status} <> 'archived'`];
  if (sp.q) where.push(ilike(schema.products.name, `%${sp.q.trim()}%`));
  if (sp.low) where.push(sql`${schema.variants.stock} <= ${shop.lowStock}`);
  const rows = await db
    .select({ v: schema.variants, name: schema.products.name, pid: schema.products.id, color: schema.colors.name, waiting: sql<number>`(select count(*)::int from ${schema.restockRequests} r where r.variant_id = "variants"."id" and r.notified_at is null)` })
    .from(schema.variants)
    .innerJoin(schema.products, eq(schema.variants.productId, schema.products.id))
    .leftJoin(schema.colors, eq(schema.variants.colorId, schema.colors.id))
    .where(and(...where))
    .orderBy(asc(schema.products.name), asc(schema.variants.id))
    .limit(600);
  const back = `/admin/inventory?${new URLSearchParams({ ...(sp.q ? { q: sp.q } : {}), ...(sp.low ? { low: "1" } : {}) })}`;
  return (
    <>
      <div className="ad-top"><h1>موجودی</h1></div>
      <Flash sp={sp} />
      <form className="row" style={{ marginBottom: 12 }}>
        <input className="in" name="q" defaultValue={sp.q} placeholder="نام محصول" style={{ maxWidth: 260 }} />
        <label className="chk"><input type="checkbox" name="low" value="1" defaultChecked={!!sp.low} /> فقط موجودی کم</label>
        <button className="btn lt">نمایش</button>
      </form>
      <form action={saveStock}>
        <input type="hidden" name="back" value={back} />
        <div className="box scroll">
          <table className="tbl matrix">
            <thead><tr><th>محصول</th><th>تنوع</th><th>کد انبار</th><th>منتظر</th><th>موجودی</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.v.id}>
                  <td><a href={`/admin/products/${r.pid}`}>{r.name}</a></td>
                  <td>{[r.v.size, r.color].filter(Boolean).join(" / ") || "—"}</td>
                  <td className="ltr note">{r.v.sku}</td>
                  <td>{Number(r.waiting) > 0 ? <span className="pill shipped">{Number(r.waiting).toLocaleString("fa-IR")} نفر</span> : ""}</td>
                  <td><input className="in ltr" name={`s${r.v.id}`} defaultValue={r.v.stock} inputMode="numeric" /></td>
                </tr>
              ))}
              {!rows.length && <tr><td colSpan={5} className="note">موردی نیست.</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="sticky-save"><button className="btn">ذخیرهٔ موجودی‌ها</button></div>
      </form>
    </>
  );
}
