import { and, asc, desc, eq, gte, lt } from "drizzle-orm";
import { redirect } from "next/navigation";
import { adminFor, requireAdmin } from "@/lib/admin";
import { slotLabel } from "@/lib/consult";
import { getDb, schema } from "@/lib/db";
import { str } from "@/lib/form";
import { Flash, type SP } from "@/components/admin/Flash";

export const metadata = { title: "مشاوره‌ها" };
const ST: Record<string, string> = { booked: "رزرو شده", done: "انجام شد", cancelled: "لغو شد" };

async function act(id: number, fd: FormData) {
  "use server";
  await adminFor("orders");
  const status = str(fd, "status");
  const db = await getDb();
  await db.update(schema.appointments).set({ ...(status in ST ? { status } : {}), adminNote: str(fd, "adminNote", 1000) }).where(eq(schema.appointments.id, id));
  redirect("/admin/appointments?ok=1");
}

export default async function Appointments({ searchParams }: { searchParams: SP }) {
  await requireAdmin("orders");
  const sp = await searchParams;
  const db = await getDb();
  const now = new Date(Date.now() - 2 * 3600000);
  const past = sp.past === "1";
  const list = await db.query.appointments.findMany({
    where: past ? lt(schema.appointments.startsAt, now) : and(gte(schema.appointments.startsAt, now)),
    orderBy: [past ? desc(schema.appointments.startsAt) : asc(schema.appointments.startsAt)],
    limit: 200,
  });
  return (
    <>
      <div className="ad-top"><h1>مشاوره‌های تصویری</h1><a className="btn lt" href="/consult" target="_blank" rel="noopener">صفحهٔ رزرو ↗</a></div>
      <Flash sp={sp} />
      <div className="tabs">
        <a href="/admin/appointments" aria-current={!past ? "page" : undefined}>پیش رو</a>
        <a href="/admin/appointments?past=1" aria-current={past ? "page" : undefined}>گذشته</a>
      </div>
      {list.map((a) => (
        <form key={a.id} className="box row" action={act.bind(null, a.id)} style={{ opacity: a.status === "cancelled" ? 0.55 : 1 }}>
          <b>{slotLabel(a.startsAt)}</b>
          <span>{a.name}</span>
          <a className="ltr" href={`https://wa.me/98${a.mobile.slice(1)}`} target="_blank" rel="noopener">{a.mobile}</a>
          <span className={`pill ${a.status === "booked" ? "shipped" : a.status === "done" ? "on" : "off"}`}>{ST[a.status]}</span>
          {a.topic && <span className="note" style={{ flexBasis: "100%" }}>{a.topic}</span>}
          <input className="in" name="adminNote" defaultValue={a.adminNote} placeholder="یادداشت" style={{ maxWidth: 260 }} />
          {a.status === "booked" && <button className="btn sm" name="status" value="done">انجام شد</button>}
          {a.status === "booked" && <button className="btn bad sm" name="status" value="cancelled">لغو</button>}
          <button className="btn lt sm" name="status" value="">ذخیرهٔ یادداشت</button>
        </form>
      ))}
      {!list.length && <div className="box note">موردی نیست. زمان‌های کاری را در «تنظیمات › مشاوره» تعیین کنید.</div>}
    </>
  );
}
