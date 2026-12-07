import { and, asc, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { adminFor, requireAdmin } from "@/lib/admin";
import { ROLES, hashPassword } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { jdatetime } from "@/lib/format";
import { bool, str } from "@/lib/form";
import { Flash, type SP } from "@/components/admin/Flash";
import { Confirm } from "@/components/admin/Confirm";
import { logAdmin } from "@/lib/audit";

export const metadata = { title: "مدیران" };

async function save(id: number | null, fd: FormData) {
  "use server";
  const me = await adminFor("admins");
  const db = await getDb();
  const username = str(fd, "username", 40).toLowerCase();
  const role = str(fd, "role") in ROLES ? str(fd, "role") : "staff";
  const pw = String(fd.get("password") || "");
  if (!/^[a-z0-9_.-]{3,40}$/.test(username)) redirect("/admin/admins?err=" + encodeURIComponent("نام کاربری: حروف انگلیسی کوچک و عدد، حداقل ۳ حرف."));
  if ((!id || pw) && pw.length < 10) redirect("/admin/admins?err=" + encodeURIComponent("رمز باید حداقل ۱۰ نویسه باشد."));
  const dup = await db.query.admins.findFirst({ where: eq(schema.admins.username, username) });
  if (dup && dup.id !== id) redirect("/admin/admins?err=" + encodeURIComponent("این نام کاربری هست."));
  const isActive = bool(fd, "isActive");
  if (id === me.id && (role !== "owner" || !isActive)) redirect("/admin/admins?err=" + encodeURIComponent("نمی‌توانید دسترسی مالکیِ خودتان را بردارید."));
  const data = { username, name: str(fd, "name", 80), role, isActive, ...(pw ? { passwordHash: await hashPassword(pw) } : {}) };
  if (id) {
    await db.update(schema.admins).set(data).where(eq(schema.admins.id, id));
    // با تغییر رمز یا غیرفعال شدن، نشست‌های فعلی آن مدیر بسته می‌شود
    if (pw || !isActive) await db.delete(schema.sessions).where(and(eq(schema.sessions.kind, "admin"), eq(schema.sessions.userId, id)));
  } else await db.insert(schema.admins).values({ ...data, passwordHash: data.passwordHash! });
  await logAdmin(me.id, id ? "admin.update" : "admin.create", username, `${role}${pw ? "، رمز تازه" : ""}${isActive ? "" : "، غیرفعال"}`);
  redirect("/admin/admins?ok=1");
}

async function reset2fa(id: number) {
  "use server";
  const me = await adminFor("admins");
  const db = await getDb();
  await db.update(schema.admins).set({ totpSecret: "", totpLastStep: 0 }).where(eq(schema.admins.id, id));
  await db.delete(schema.sessions).where(and(eq(schema.sessions.kind, "admin"), eq(schema.sessions.userId, id)));
  await logAdmin(me.id, "2fa.reset", `admin:${id}`);
  redirect("/admin/admins?ok=" + encodeURIComponent("ورود دومرحله‌ای این مدیر خاموش شد؛ می‌تواند دوباره روشنش کند."));
}

export default async function Admins({ searchParams }: { searchParams: SP }) {
  const me = await requireAdmin("admins");
  const db = await getDb();
  const list = await db.query.admins.findMany({ orderBy: [asc(schema.admins.id)] });
  const Form = ({ a }: { a?: (typeof list)[number] }) => (
    <form action={save.bind(null, a?.id ?? null)} className="g4" style={{ alignItems: "end" }}>
      <label className="f">نام کاربری<input className="in ltr" name="username" defaultValue={a?.username} required autoComplete="off" /></label>
      <label className="f">نام<input className="in" name="name" defaultValue={a?.name} /></label>
      <label className="f">نقش
        <select className="in" name="role" defaultValue={a?.role ?? "staff"}>
          {Object.entries(ROLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </label>
      <label className="f">{a ? "رمز تازه (خالی = بدون تغییر)" : "رمز (حداقل ۱۰ نویسه)"}<input className="in ltr" type="password" name="password" autoComplete="new-password" /></label>
      <label className="chk"><input type="checkbox" name="isActive" defaultChecked={a?.isActive ?? true} /> فعال</label>
      <div className="note">{a?.lastLoginAt ? `آخرین ورود: ${jdatetime(a.lastLoginAt)}` : ""}</div>
      <div />
      <div><button className="btn">{a ? "ذخیره" : "افزودن مدیر"}</button></div>
    </form>
  );
  return (
    <>
      <div className="ad-top"><h1>مدیران</h1></div>
      <div className="box note">
        <b>مالک:</b> همه‌چیز. <b>مدیر فروشگاه:</b> همه‌چیز جز پرداخت، پیامک و مدیران. <b>کارمند:</b> فقط سفارش‌ها، مشتری‌ها و موجودی/محصولات.
      </div>
      <Flash sp={await searchParams} />
      {list.map((a) => (
        <div key={a.id} className="box">
          <p className="note" style={{ marginTop: 0 }}>{a.id === me.id ? "(خودتان) · " : ""}ورود دومرحله‌ای: {a.totpSecret ? "روشن" : "خاموش"}</p>
          <Form a={a} />
          {a.totpSecret && a.id !== me.id && <form action={reset2fa.bind(null, a.id)} style={{ marginTop: 8 }}><Confirm text="ورود دومرحله‌ای این مدیر خاموش شود؟ (مثلاً گوشی‌اش گم شده)" label="خاموش کردن ورود دومرحله‌ای" className="btn lt sm" /></form>}
        </div>
      ))}
      <div className="box"><h2>مدیر تازه</h2><Form /></div>
    </>
  );
}
