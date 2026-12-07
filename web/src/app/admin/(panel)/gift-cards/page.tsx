import { desc, eq, ilike, sql } from "drizzle-orm";
import { logAdmin } from "@/lib/audit";
import { redirect } from "next/navigation";
import { adminFor, requireAdmin } from "@/lib/admin";
import { getDb, schema } from "@/lib/db";
import { fa, jdate, normalizeMobile, toman } from "@/lib/format";
import { bool, int, str } from "@/lib/form";
import { issueGiftCard } from "@/lib/giftcards";
import { Flash, type SP } from "@/components/admin/Flash";

export const metadata = { title: "کارت‌های هدیه" };

async function create(fd: FormData) {
  "use server";
  const me = await adminFor("marketing");
  const amount = int(fd, "amount");
  if (amount < 10000) redirect("/admin/gift-cards?err=" + encodeURIComponent("مبلغ را وارد کنید."));
  const m = normalizeMobile(str(fd, "recipientMobile"));
  const r = await issueGiftCard({
    amount,
    recipientName: str(fd, "recipientName", 60),
    recipientMobile: m,
    message: str(fd, "message", 300),
    orderId: null,
    senderName: "Aven",
    sendSms: bool(fd, "sendSms") && !!m,
  });
  await logAdmin(me.id, "giftcard.create", r.card.code, `${amount.toLocaleString("fa-IR")} تومان`);
  redirect(`/admin/gift-cards?ok=${encodeURIComponent(`کارت ${r.card.code} ساخته شد. ${r.sms}`)}`);
}
async function toggle(id: number, on: boolean) {
  "use server";
  await adminFor("marketing");
  const db = await getDb();
  await db.update(schema.giftCards).set({ isActive: on }).where(eq(schema.giftCards.id, id));
  redirect("/admin/gift-cards?ok=1");
}

export default async function GiftCards({ searchParams }: { searchParams: SP }) {
  await requireAdmin("marketing");
  const sp = await searchParams;
  const db = await getDb();
  const q = (sp.q || "").trim().toUpperCase();
  const rows = await db
    .select({ g: schema.giftCards, order: schema.orders.number })
    .from(schema.giftCards)
    .leftJoin(schema.orders, eq(schema.giftCards.orderId, schema.orders.id))
    .where(q ? ilike(schema.giftCards.code, `%${q}%`) : undefined)
    .orderBy(desc(schema.giftCards.id))
    .limit(200);
  const [st] = await db
    .select({ sold: sql<number>`coalesce(sum(${schema.giftCards.initialAmount}),0)::bigint`, open: sql<number>`coalesce(sum(${schema.giftCards.balance}) filter (where ${schema.giftCards.isActive}),0)::bigint`, n: sql<number>`count(*)::int` })
    .from(schema.giftCards);
  return (
    <>
      <div className="ad-top"><h1>کارت‌های هدیه</h1><a className="btn lt" href="/gift-card" target="_blank" rel="noopener">صفحهٔ خرید ↗</a></div>
      <Flash sp={sp} />
      <div className="kpis">
        <div className="kpi"><span>تعداد کارت</span><b>{fa(Number(st.n))}</b></div>
        <div className="kpi"><span>جمع مبلغ صادرشده</span><b>{toman(Number(st.sold))}</b></div>
        <div className="kpi"><span>موجودی استفاده‌نشده (بدهی به مشتری)</span><b>{toman(Number(st.open))}</b></div>
      </div>
      <form action={create} className="box" style={{ display: "grid", gap: 12 }}>
        <h2 style={{ margin: 0 }}>ساخت کارت دستی (هدیهٔ Aven، جبران، همکاری)</h2>
        <div className="g4">
          <label className="f">مبلغ (تومان)<input className="in ltr" name="amount" required /></label>
          <label className="f">نام گیرنده<input className="in" name="recipientName" /></label>
          <label className="f">موبایل گیرنده<input className="in ltr" name="recipientMobile" /></label>
          <label className="f">پیام<input className="in" name="message" /></label>
        </div>
        <div className="row"><label className="chk"><input type="checkbox" name="sendSms" defaultChecked /> کد با پیامک برای گیرنده فرستاده شود</label><span className="sp" /><button className="btn">ساخت کارت</button></div>
      </form>
      <form className="row" style={{ marginBottom: 12 }}>
        <input className="in ltr" name="q" defaultValue={sp.q} placeholder="جست‌وجوی کد" style={{ maxWidth: 260 }} />
        <button className="btn lt">جست‌وجو</button>
      </form>
      <div className="box scroll">
        <table className="tbl">
          <thead><tr><th>کد</th><th>گیرنده</th><th className="num">مبلغ</th><th className="num">مانده</th><th>اعتبار تا</th><th>منبع</th><th></th></tr></thead>
          <tbody>
            {rows.map(({ g, order }) => (
              <tr key={g.id} style={{ opacity: g.isActive ? 1 : 0.5 }}>
                <td className="ltr"><b>{g.code}</b></td>
                <td>{g.recipientName || "—"}<div className="note ltr">{g.recipientMobile}</div></td>
                <td className="num">{toman(g.initialAmount)}</td>
                <td className="num">{toman(g.balance)}</td>
                <td>{g.expiresAt ? jdate(g.expiresAt) : "بدون انقضا"}</td>
                <td>{order ? <a href={`/admin/orders/${g.orderId}`}>{order}</a> : "دستی"}</td>
                <td><form action={toggle.bind(null, g.id, !g.isActive)}><button className="btn lt sm">{g.isActive ? "غیرفعال" : "فعال"}</button></form></td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={7} className="note">کارتی نیست.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
