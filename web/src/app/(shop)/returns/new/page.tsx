import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { getCustomer } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { returnDays } from "@/lib/business-days";
import { canRequestReturn, RETURN_STATUS } from "@/lib/returns";
import { getSetting } from "@/lib/settings";
import { jdate } from "@/lib/format";

export const dynamic = "force-dynamic";
export const metadata = { title: "مرجوعی و تعویض", robots: { index: false } };

async function load(number: string, key: string) {
  const db = await getDb();
  const o = await db.query.orders.findFirst({ where: eq(schema.orders.number, number) });
  const me = await getCustomer();
  if (!o || !((key && key === o.accessKey) || (me && me.id === o.customerId))) return null;
  return o;
}

async function submit(fd: FormData) {
  "use server";
  const number = String(fd.get("order") || "");
  const key = String(fd.get("key") || "");
  const o = await load(number, key);
  if (!o) redirect("/");
  const back = `/returns/new?order=${encodeURIComponent(number)}&key=${encodeURIComponent(key)}`;
  const chk = await canRequestReturn(o);
  if (!chk.ok) redirect(`${back}&err=${encodeURIComponent(chk.reason)}`);
  const db = await getDb();
  const items = await db.query.orderItems.findMany({ where: eq(schema.orderItems.orderId, o.id) });
  const type = fd.get("type") === "exchange" ? "exchange" : "return";
  const lines = items
    .filter((it) => fd.get(`i${it.id}`) === "on")
    .map((it) => ({
      orderItemId: it.id,
      qty: Math.max(1, Math.min(it.qty, Number(fd.get(`q${it.id}`)) || 1)),
      reason: String(fd.get(`r${it.id}`) || "").slice(0, 100),
      ...(type === "exchange" ? { exchangeSize: String(fd.get(`s${it.id}`) || "").slice(0, 10) } : {}),
    }));
  if (!lines.length) redirect(`${back}&err=${encodeURIComponent("حداقل یک کالا را انتخاب کنید.")}`);
  await db.insert(schema.returnRequests).values({ orderId: o.id, type, items: lines, note: String(fd.get("note") || "").slice(0, 1000) });
  await db.insert(schema.orderEvents).values({ orderId: o.id, message: `مشتری درخواست ${type === "exchange" ? "تعویض" : "مرجوعی"} ثبت کرد` });
  redirect(`${back}&done=1`);
}

export default async function NewReturn({ searchParams }: { searchParams: Promise<{ order?: string; key?: string; err?: string; done?: string }> }) {
  const sp = await searchParams;
  const o = await load(sp.order || "", sp.key || "");
  if (!o) redirect(`/account?next=${encodeURIComponent(`/returns/new?order=${sp.order ?? ""}`)}`);
  const db = await getDb();
  const [items, cfg, shop, reqs] = await Promise.all([
    db.query.orderItems.findMany({ where: eq(schema.orderItems.orderId, o.id) }),
    getSetting("returns"),
    getSetting("shop"),
    db.query.returnRequests.findMany({ where: eq(schema.returnRequests.orderId, o.id) }),
  ]);
  const chk = await canRequestReturn(o);
  return (
    <div className="w band" style={{ maxWidth: 820 }}>
      <h1 className="page-title">مرجوعی و تعویض</h1>
      <p className="muted">سفارش <span className="ltr">{o.number}</span>. تا {returnDays(cfg.days).toLocaleString("fa-IR")} روز کاری پس از تحویل، کالای پوشیده‌نشده با برچسب سالم را می‌توانید بازگردانید یا سایزش را عوض کنید.</p>
      {sp.err && <p className="err" role="alert">{sp.err}</p>}
      {sp.done && <div className="gift-box"><b>درخواست شما ثبت شد.</b>{"\n"}پس از بررسی، نتیجه و نشانی ارسال با پیامک اعلام می‌شود.</div>}
      {reqs.map((r) => (
        <div key={r.id} className="row"><span>درخواست {r.type === "exchange" ? "تعویض" : "مرجوعی"} — {jdate(r.createdAt)}</span><span className="st">{RETURN_STATUS[r.status]}</span></div>
      ))}
      {chk.ok ? (
        <form action={submit} className="step" style={{ display: "grid", gap: 14, marginTop: 20 }}>
          <input type="hidden" name="order" value={o.number} />
          <input type="hidden" name="key" value={sp.key || ""} />
          <fieldset className="fit-in">
            <label><input type="radio" name="type" value="exchange" defaultChecked /> تعویض سایز</label>
            <label><input type="radio" name="type" value="return" /> بازگرداندن و بازپرداخت</label>
          </fieldset>
          {items.filter((it) => it.variantId).map((it) => (
            <div key={it.id} className="rv-head" style={{ alignItems: "start", flexWrap: "wrap" }}>
              <label className="fit-in" style={{ minWidth: 220 }}><input type="checkbox" name={`i${it.id}`} /> <b>{it.name}</b> <span className="note">{[it.size, it.color].filter(Boolean).join(" · ")}</span></label>
              {it.qty > 1 && <label className="f" style={{ width: 90 }}>تعداد<input className="field" type="number" name={`q${it.id}`} min={1} max={it.qty} defaultValue={1} /></label>}
              <label className="f">دلیل<select className="field" name={`r${it.id}`}>{cfg.reasons.map((x) => <option key={x}>{x}</option>)}</select></label>
              {it.size && <label className="f">سایز جدید (برای تعویض)<select className="field" name={`s${it.id}`}><option value="">—</option>{shop.sizes.filter((s) => s !== it.size).map((s) => <option key={s}>{s}</option>)}</select></label>}
            </div>
          ))}
          <label className="f">توضیح (اختیاری)<textarea className="field" name="note" maxLength={1000} /></label>
          <button className="btn">ثبت درخواست</button>
        </form>
      ) : (
        !sp.done && <p className="note">{chk.reason}</p>
      )}
    </div>
  );
}
