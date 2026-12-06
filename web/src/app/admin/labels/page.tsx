/** چاپ گروهی برچسب ارسال (A4، هر برگه ۸ برچسب). /admin/labels?id=1&id=2 */
import { inArray } from "drizzle-orm";
import { requireAdmin } from "@/lib/admin";
import { getDb, schema } from "@/lib/db";
import { getSetting } from "@/lib/settings";
import { Print } from "./print";

export const dynamic = "force-dynamic";
export const metadata = { title: "برچسب‌های ارسال", robots: { index: false } };

export default async function Labels({ searchParams }: { searchParams: Promise<{ id?: string | string[] }> }) {
  await requireAdmin("orders");
  const raw = (await searchParams).id;
  const ids = (Array.isArray(raw) ? raw : raw ? [raw] : []).map(Number).filter((n) => n > 0).slice(0, 200);
  const db = await getDb();
  const orders = ids.length ? await db.query.orders.findMany({ where: inArray(schema.orders.id, ids) }) : [];
  const items = ids.length ? await db.query.orderItems.findMany({ where: inArray(schema.orderItems.orderId, ids) }) : [];
  const [store, inv] = await Promise.all([getSetting("store"), getSetting("invoice")]);
  return (
    <div style={{ fontFamily: "Vazirmatn, Tahoma, sans-serif" }}>
        <style>{`
          @page { size: A4; margin: 8mm; }
          .sheet { display: grid; grid-template-columns: 1fr 1fr; gap: 4mm; }
          .lb { border: 1px dashed #999; padding: 5mm; height: 64mm; box-sizing: border-box; font-size: 12.5px; line-height: 1.7; break-inside: avoid; display: flex; flex-direction: column; }
          .lb b.to { font-size: 15px; }
          .lb .from { margin-top: auto; font-size: 10.5px; color: #555; border-top: 1px solid #ddd; padding-top: 2mm; }
          .lb .no { float: left; font-family: monospace; direction: ltr; }
          .bar { padding: 10px; text-align: center; } @media print { .bar { display: none; } }
        `}</style>
        <div className="bar"><Print /> {orders.length.toLocaleString("fa-IR")} برچسب</div>
        <div className="sheet">
          {orders.map((o) => (
            <div className="lb" key={o.id}>
              <div><span className="no">{o.number}</span>{o.isGift ? "🎁 هدیه" : ""}</div>
              <b className="to">{o.name}</b>
              <div>{o.province}، {o.city}</div>
              <div>{o.address}</div>
              <div>کد پستی: <span style={{ direction: "ltr", display: "inline-block" }}>{o.postcode || "—"}</span> · موبایل: <span style={{ direction: "ltr", display: "inline-block" }}>{o.mobile}</span></div>
              <div style={{ fontSize: 11, color: "#444" }}>{o.shippingMethod} — {items.filter((i) => i.orderId === o.id).reduce((a, i) => a + i.qty, 0).toLocaleString("fa-IR")} قلم</div>
              <div className="from">فرستنده: {inv.sellerName || store.name} — {inv.address || store.address} {inv.postcode && `— کد پستی ${inv.postcode}`} {(inv.phone || store.phone) && `— ${inv.phone || store.phone}`}</div>
            </div>
          ))}
        </div>
        {!orders.length && <p style={{ textAlign: "center" }}>سفارشی انتخاب نشده.</p>}
    </div>
  );
}
