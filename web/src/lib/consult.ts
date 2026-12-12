/**
 * مشاورهٔ تصویری آنلاین: زمان‌های خالی از روی تنظیمات (روزهای کاری، ساعت شروع/پایان، مدت)، رزرو، پیامک تأیید و یادآوری.
 * همهٔ زمان‌ها به وقت تهران (+03:30، بدون ساعت تابستانی).
 */
import "server-only";
import { and, eq, gte, isNull, lte, sql } from "drizzle-orm";
import { getDb, schema } from "./db";
import { jdate } from "./format";
import { notifyAdmins } from "./jobs";
import { getSetting } from "./settings";
import { sendSms } from "./sms";

const TZ = 3.5 * 3600000;
const WEEK = ["یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه", "شنبه"];
const hm = (s: string) => {
  const m = s.match(/^(\d{1,2}):(\d{2})$/);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};

/** «سه‌شنبه ۱۴۰۵/۰۹/۱۸ ساعت ۱۴:۰۰» */
export function slotLabel(d: Date) {
  const t = new Date(d.getTime() + TZ);
  const time = `${String(t.getUTCHours()).padStart(2, "0")}:${String(t.getUTCMinutes()).padStart(2, "0")}`;
  return `${WEEK[t.getUTCDay()]} ${jdate(d)} ساعت ${time.replace(/\d/g, (x) => "۰۱۲۳۴۵۶۷۸۹"[+x])}`;
}

export async function freeSlots() {
  const c = await getSetting("consult");
  const start = hm(c.start);
  const end = hm(c.end);
  const dur = Math.max(10, Math.min(180, c.duration));
  if (!c.enabled || start === null || end === null || end <= start) return [];
  const now = Date.now();
  const earliest = now + Math.max(0, c.minNoticeHours) * 3600000;
  const db = await getDb();
  const horizon = new Date(now + (c.daysAhead + 1) * 86400000);
  const booked = new Set(
    (await db.query.appointments.findMany({ where: and(eq(schema.appointments.status, "booked"), gte(schema.appointments.startsAt, new Date(now)), lte(schema.appointments.startsAt, horizon)) })).map((a) =>
      a.startsAt.getTime(),
    ),
  );
  const t0 = new Date(now + TZ);
  const days: { day: string; slots: { iso: string; time: string }[] }[] = [];
  for (let i = 0; i <= Math.min(30, c.daysAhead); i++) {
    const midnightUtc = Date.UTC(t0.getUTCFullYear(), t0.getUTCMonth(), t0.getUTCDate() + i) - TZ; // نیمه‌شب تهران
    const weekday = new Date(midnightUtc + TZ).getUTCDay();
    if (!c.days.map(Number).includes(weekday)) continue;
    const slots = [];
    for (let m = start; m + dur <= end; m += dur) {
      const at = midnightUtc + m * 60000;
      if (at < earliest || booked.has(at)) continue;
      slots.push({ iso: new Date(at).toISOString(), time: `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}` });
    }
    if (slots.length) days.push({ day: `${WEEK[weekday]} ${jdate(new Date(midnightUtc + 12 * 3600000))}`, slots });
  }
  return days;
}

export async function book(o: { at: string; name: string; mobile: string; topic: string; productId: number | null }) {
  const at = new Date(o.at);
  if (Number.isNaN(at.getTime())) return { ok: false as const, message: "زمان را انتخاب کنید." };
  const free = (await freeSlots()).flatMap((d) => d.slots).some((s) => new Date(s.iso).getTime() === at.getTime());
  if (!free) return { ok: false as const, message: "این زمان دیگر خالی نیست؛ زمان دیگری انتخاب کنید." };
  const db = await getDb();
  const slotKey = Math.floor(at.getTime() / 60000);
  const a = await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(1405, ${slotKey}::int)`);
    const taken = await tx.query.appointments.findFirst({
      where: and(eq(schema.appointments.status, "booked"), eq(schema.appointments.startsAt, at)),
    });
    if (taken) return null;
    const [row] = await tx
      .insert(schema.appointments)
      .values({ startsAt: at, name: o.name, mobile: o.mobile, topic: o.topic, productId: o.productId })
      .returning();
    return row;
  });
  if (!a) return { ok: false as const, message: "این زمان دیگر خالی نیست؛ زمان دیگری انتخاب کنید." };
  const label = slotLabel(at);
  const s = await getSetting("sms");
  if (s.enabled && s.consultTemplate) await sendSms(o.mobile, s.consultTemplate, [o.name.split(" ")[0], label]);
  await notifyAdmins(`مشاورهٔ تازه: ${o.name} ${o.mobile}، ${label}${o.topic ? ` — ${o.topic.slice(0, 60)}` : ""}`);
  return { ok: true as const, id: a.id, label };
}

/** یادآوری حدود یک ساعت قبل (از کار ۱۵ دقیقه‌ای). */
export async function consultReminders() {
  const s = await getSetting("sms");
  if (!s.enabled || !s.consultTemplate) return 0;
  const db = await getDb();
  const list = await db.query.appointments.findMany({
    where: and(eq(schema.appointments.status, "booked"), isNull(schema.appointments.remindedAt), gte(schema.appointments.startsAt, new Date()), lte(schema.appointments.startsAt, new Date(Date.now() + 75 * 60000))),
  });
  let n = 0;
  for (const a of list) {
    await db.update(schema.appointments).set({ remindedAt: new Date() }).where(eq(schema.appointments.id, a.id));
    if ((await sendSms(a.mobile, s.consultTemplate, [a.name.split(" ")[0], slotLabel(a.startsAt)])).ok) n++;
  }
  return n;
}
