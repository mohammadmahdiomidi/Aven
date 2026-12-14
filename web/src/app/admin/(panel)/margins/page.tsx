import { and, eq, gte, inArray, lt, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { adminFor, requireAdmin } from "@/lib/admin";
import { logAdmin } from "@/lib/audit";
import { getDb, schema } from "@/lib/db";
import { fa, toman, toLatinDigits } from "@/lib/format";
import { range } from "@/lib/reports";
import type { SP } from "@/components/admin/Flash";

export const metadata = { title:"هزینه و حاشیهٔ فروش" };

async function save(productId:number, filter:string, fd:FormData) {
  "use server";
  const user = await adminFor("settings");
  const raw = toLatinDigits(String(fd.get("unitCost") ?? "")).replace(/[,،٬\s]/g,"");
  if (!/^\d{1,12}$/.test(raw)) redirect("/admin/margins?"+filter+"&invalid=1");
  const db = await getDb();
  const unitCost = Number(raw);
  await db.insert(schema.productCosts).values({ productId, unitCost }).onConflictDoUpdate({
    target:schema.productCosts.productId, set:{unitCost,updatedAt:new Date()},
  });
  await logAdmin(user.id,"cost.update",String(productId));
  redirect("/admin/margins?"+filter+"&saved="+productId);
}

export default async function Margins({ searchParams }: {searchParams:SP}) {
  await requireAdmin("settings");
  const sp = await searchParams;
  const r = range(sp.from,sp.to);
  const db = await getDb();
  const p = schema.products, i = schema.orderItems, c = schema.productCosts, o = schema.orders;
  const rows = await db.select({id:p.id,name:p.name,cost:c.unitCost,price:p.price})
    .from(p).leftJoin(c,eq(c.productId,p.id)).orderBy(p.name);
  const sales = await db.select({id:i.productId, units:sql<number>`sum(${i.qty})::int`,
    amount:sql<number>`sum(${i.qty} * ${i.price})`.mapWith(Number)})
    .from(i).innerJoin(o,eq(o.id,i.orderId)).where(and(
      inArray(o.status,["paid","processing","shipped","delivered"]),gte(o.paidAt,r.start),lt(o.paidAt,r.end)
    )).groupBy(i.productId);
  const filter = new URLSearchParams({from:r.from,to:r.to}).toString();
  return <>
    <div className="ad-top"><h1>هزینه و حاشیهٔ فروش</h1></div>
    <form className="row">
      <label className="f">از تاریخ شمسی<input className="in" name="from" defaultValue={r.from}/></label>
      <label className="f">تا تاریخ شمسی<input className="in" name="to" defaultValue={r.to}/></label>
      <button className="btn">نمایش</button>
    </form>
    <p className="note">برآورد دوره با هزینهٔ فعلی هر واحد انجام می‌شود. از جمع قیمت اقلام فروخته‌شده، هزینهٔ واحدها کم می‌شود. تخفیف کل سفارش، مالیات، ارسال، مرجوعی جزئی و هزینهٔ جذب در محاسبه نیستند. تغییر هزینه، برآورد دوره‌های قبلی را هم تغییر می‌دهد.</p>
    {sp.invalid && <p role="alert">هزینه را به تومان، به صورت عدد صحیح وارد کنید.</p>}
    <div className="box scroll"><table className="tbl"><thead><tr><th>محصول</th><th>هزینهٔ واحد (تومان)</th><th>حاشیهٔ قیمت فهرست</th><th>فروش دوره</th><th>مازاد بر هزینهٔ کالا</th></tr></thead><tbody>
      {rows.map(row=>{
        const sold = sales.find(s=>s.id===row.id);
        return <tr key={row.id}><td>{row.name}</td><td>
          <form action={save.bind(null,row.id,filter)} className="row">
            <input aria-label={`هزینهٔ ${row.name}`} className="in" style={{width:130}} name="unitCost" defaultValue={row.cost ?? ""} inputMode="numeric" required/>
            <button className="btn sm">ذخیره</button>{sp.saved===String(row.id) && <span role="status">ذخیره شد</span>}
          </form>
        </td><td>{row.price && row.cost !== null ? fa(Math.round(1000*(row.price-row.cost)/row.price)/10)+"٪" : "—"}</td>
        <td>{sold ? fa(sold.units)+" عدد · "+toman(sold.amount) : "—"}</td>
        <td>{sold && row.cost !== null ? toman(sold.amount - row.cost*sold.units) : "—"}</td></tr>;
      })}
    </tbody></table></div>
  </>;
}
