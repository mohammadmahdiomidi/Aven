import { notFound } from "next/navigation";
import { desc } from "drizzle-orm";
import { requireAdmin } from "@/lib/admin";
import { getDb, schema } from "@/lib/db";
import { jdatetime } from "@/lib/format";
import { getSetting } from "@/lib/settings";
import { getMediaMap, imageUrl, mediaUrl } from "@/lib/media";
import { SettingsForm } from "@/components/admin/SettingsForm";
import { SECTIONS } from "../fields";
import { saveSettings } from "../actions";
import { SmsTest } from "./sms-test";
import { EmailTest } from "./email-test";
import { Stamp } from "@/components/Stamp";
import { jdate } from "@/lib/format";

export default async function SettingsPage({ params }: { params: Promise<{ section: string }> }) {
  const sec = SECTIONS[(await params).section];
  if (!sec) notFound();
  await requireAdmin(sec.key === "payment" || sec.key === "sms" || sec.key === "alerts" || sec.key === "email" ? "secure" : "settings");
  const value = { ...(await getSetting(sec.key)) } as Record<string, unknown>;
  // کلید API پیامک هرگز به مرورگر فرستاده نمی‌شود
  const hasKey = (sec.key === "sms" && !!value.apiKey) || (sec.key === "email" && !!value.pass) || (sec.key === "payment" && !!value.digipayPassword);
  if (sec.key === "sms") value.apiKey = "";
  if (sec.key === "email") value.pass = "";
  if (sec.key === "payment") { value.digipayPassword = ""; value.digipayClientSecret = ""; }
  const db = await getDb();
  const mediaFields = sec.fields.filter((f) => f.type === "media").map((f) => f.k);
  const mm = await getMediaMap(mediaFields.map((k) => value[k] as number | null));
  const media = Object.fromEntries(
    mediaFields.map((k) => {
      const r = value[k] ? mm.get(value[k] as number) : undefined;
      return [k, r ? { id: r.id, kind: r.kind, name: r.originalName, url: r.kind === "image" ? imageUrl(r, 400) : mediaUrl(r.path) } : null];
    }),
  );
  const elog = sec.key === "email" ? await db.select().from(schema.emailLog).orderBy(desc(schema.emailLog.id)).limit(15) : [];
  const log = sec.key === "sms" ? await db.select().from(schema.smsLog).orderBy(desc(schema.smsLog.id)).limit(15) : [];
  return (
    <>
      <div className="ad-top"><h1>تنظیمات: {sec.title}</h1></div>
      {sec.intro && <p className="note" style={{ marginTop: -8 }}>{sec.intro}</p>}
      {hasKey && <p className="note">{sec.key === "email" ? "رمز SMTP" : sec.key === "payment" ? "رمز و client_secret دیجی‌پی" : "کلید API"} ذخیره شده است؛ برای تغییر، مقدار تازه را وارد کنید (خالی = بدون تغییر).</p>}
      <SettingsForm fields={sec.fields} value={value as never} media={media} save={saveSettings.bind(null, sec.key)} />
      {sec.key === "invoice" && (
        <div className="box">
          <h2>پیش‌نمایش مهر</h2>
          <div className="row" style={{ gap: 32 }}>
            {media.stampImageId ? <img src={media.stampImageId.url} alt="" style={{ width: 150 }} /> : <Stamp color={String(value.stampColor)} bottom={String(value.stampText)} date={jdate(new Date())} id="pv" />}
            <p className="note">پس از ذخیره، روی فاکتور هر سفارش پرداخت‌شده با تاریخ همان سفارش زده می‌شود. مهر طراحی‌شده یک نشان برند است؛ اگر مهر ثبت‌شدهٔ شرکت دارید، عکسش را بارگذاری کنید.</p>
          </div>
        </div>
      )}
      {sec.key === "email" && (
        <>
          <EmailTest />
          <div className="box">
            <h2>گزارش آخرین ایمیل‌ها</h2>
            <div className="scroll">
              <table className="tbl">
                <thead><tr><th>زمان</th><th>به</th><th>موضوع</th><th>نتیجه</th></tr></thead>
                <tbody>
                  {elog.map((l) => (
                    <tr key={l.id}><td>{jdatetime(l.createdAt)}</td><td className="ltr">{l.to}</td><td>{l.subject}</td><td><span className={`pill ${l.ok ? "on" : "off"}`}>{l.ok ? "ارسال شد" : "ناموفق"}</span> <span className="note">{l.ok ? "" : l.detail}</span></td></tr>
                  ))}
                  {!elog.length && <tr><td colSpan={4} className="note">هنوز ایمیلی ارسال نشده است.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
      {sec.key === "sms" && (
        <>
          <SmsTest />
          <div className="box">
            <h2>گزارش آخرین پیامک‌ها</h2>
            <div className="scroll">
              <table className="tbl">
                <thead><tr><th>زمان</th><th>موبایل</th><th>الگو</th><th>نتیجه</th></tr></thead>
                <tbody>
                  {log.map((l) => (
                    <tr key={l.id}><td>{jdatetime(l.createdAt)}</td><td className="ltr">{l.mobile}</td><td className="ltr">{l.template}</td><td><span className={`pill ${l.ok ? "on" : "off"}`}>{l.ok ? "ارسال شد" : "ناموفق"}</span> <span className="note">{l.ok ? "" : l.detail}</span></td></tr>
                  ))}
                  {!log.length && <tr><td colSpan={4} className="note">هنوز پیامکی ارسال نشده است.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </>
  );
}
