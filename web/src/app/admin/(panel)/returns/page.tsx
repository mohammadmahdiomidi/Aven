import { desc, eq, inArray, sql } from "drizzle-orm";
import { logAdmin } from "@/lib/audit";
import { redirect } from "next/navigation";
import { adminFor, requireAdmin } from "@/lib/admin";
import { getDb, schema } from "@/lib/db";
import { fa, jdatetime, toman } from "@/lib/format";
import { int, str } from "@/lib/form";
import { RETURN_STATUS, setReturnStatus } from "@/lib/returns";
import { Flash, type SP } from "@/components/admin/Flash";

export const metadata = { title: "مرجوعی و تعویض" };

async function act(id: number, fd: FormData) {
  "use server";
  const a = await adminFor("orders");
  const status = str(fd, "status");
  if (!(status in RETURN_STATUS)) redirect("/admin/returns");
  try {
    await logAdmin(a.id, "return.status", `return:${id}`, status);
    await setReturnStatus(id, status, a.id, { refundAmount: status === "refunded" ? int(fd, "refundAmount") : undefined, adminNote: str(fd, "adminNote", 1000) });
  } catch (e) {
    redirect(`/admin/returns?err=${encodeURIComponent(e instanceof Error ? e.message : "خطا")}`);
  }
  redirect(`/admin/returns?status=${status}&ok=1`);
}

export default async function Returns({ searchParams }: { searchParams: SP }) {
  await requireAdmin("orders");
  const sp = await searchParams;
  const status = sp.status && sp.status in RETURN_STATUS ? sp.status : "requested";
  const db = await getDb();
  const rows = await db
    .select({ r: schema.returnRequests, o: schema.orders })
    .from(schema.returnRequests)
    .innerJoin(schema.orders, eq(schema.returnRequests.orderId, schema.orders.id))
    .where(eq(schema.returnRequests.status, status))
    .orderBy(desc(schema.returnRequests.id))
    .limit(100);
  const items = rows.length ? await db.query.orderItems.findMany({ where: inArray(schema.orderItems.orderId, rows.map((x) => x.o.id)) }) : [];
  const counts = await db.select({ s: schema.returnRequests.status, n: sql<number>`count(*)::int` }).from(schema.returnRequests).groupBy(schema.returnRequests.status);
  const NEXT: Record<string, string[]> = {
    requested: ["approved", "rejected"],
    approved: ["received", "rejected"],
    received: ["refunded", "exchanged"],
    refunded: [],
    exchanged: [],
    rejected: ["approved"],
  };
  return (
    <>
      <div className="ad-top"><h1>مرجوعی و تعویض</h1></div>
      <p className="note" style={{ marginTop: -8 }}>روند: درخواست ← تأیید (مشتری می‌فرستد) ← کالا رسید (خودکار به انبار برمی‌گردد) ← بازپرداخت یا ارسال تعویض. هر مرحله با الگوی «وضعیت مرجوعی» به مشتری پیامک می‌شود.</p>
      <Flash sp={sp} />
      <div className="tabs">
        {Object.entries(RETURN_STATUS).map(([k, v]) => (
          <a key={k} href={`/admin/returns?status=${k}`} aria-current={status === k ? "page" : undefined}>{v} <span className="note">{fa(counts.find((c) => c.s === k)?.n ?? 0)}</span></a>
        ))}
      </div>
      {rows.map(({ r, o }) => {
        const value = r.items.reduce((a, l) => a + (items.find((i) => i.id === l.orderItemId)?.price ?? 0) * l.qty, 0);
        return (
          <div key={r.id} className="box" style={{ display: "grid", gap: 10 }}>
            <div className="row">
              <span className={`pill ${r.type === "exchange" ? "shipped" : "off"}`}>{r.type === "exchange" ? "تعویض" : "مرجوعی"}</span>
              <a href={`/admin/orders/${o.id}`}><b>{o.number}</b></a>
              <span>{o.name}</span><span className="note ltr">{o.mobile}</span>
              <span className="note">{jdatetime(r.createdAt)}</span>
            </div>
            <table className="tbl">
              <tbody>
                {r.items.map((l) => {
                  const it = items.find((i) => i.id === l.orderItemId);
                  return (
                    <tr key={l.orderItemId}>
                      <td>{it?.name} <span className="note">{[it?.size, it?.color].filter(Boolean).join(" · ")}</span></td>
                      <td>× {fa(l.qty)}</td>
                      <td>{l.reason}</td>
                      <td>{l.exchangeSize ? <>سایز جدید: <b>{l.exchangeSize}</b></> : ""}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {r.note && <p className="note" style={{ margin: 0 }}>توضیح مشتری: {r.note}</p>}
            {r.refundAmount > 0 && <p className="note" style={{ margin: 0 }}>بازپرداخت شد: {toman(r.refundAmount)}</p>}
            {NEXT[r.status].length > 0 && (
              <form action={act.bind(null, r.id)} className="row">
                <input className="in" name="adminNote" defaultValue={r.adminNote} placeholder="یادداشت داخلی" style={{ maxWidth: 260 }} />
                {NEXT[r.status].includes("refunded") && <input className="in ltr" name="refundAmount" defaultValue={value} style={{ maxWidth: 150 }} title="مبلغ بازپرداخت" />}
                {NEXT[r.status].map((s) => (
                  <button key={s} className={`btn sm${s === "rejected" ? " bad" : ""}`} name="status" value={s}>{RETURN_STATUS[s]}</button>
                ))}
              </form>
            )}
          </div>
        );
      })}
      {!rows.length && <div className="box note">موردی نیست.</div>}
    </>
  );
}
