import { and, eq, ne } from "drizzle-orm";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin";
import { currentSessionId, getAdmin, hashPassword, verifyPassword } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { Flash, type SP } from "@/components/admin/Flash";
import QRCode from "qrcode";
import { logAdmin } from "@/lib/audit";
import { newSecret, openSecret, otpauthUrl, readToken, sealSecret, signToken, verifyTotp } from "@/lib/totp";

export const metadata = { title: "رمز من" };

async function change(fd: FormData) {
  "use server";
  const a = await getAdmin();
  if (!a) redirect("/admin/login");
  const db = await getDb();
  const row = await db.query.admins.findFirst({ where: eq(schema.admins.id, a.id) });
  const cur = String(fd.get("current") || "");
  const pw = String(fd.get("password") || "");
  if (!row || !(await verifyPassword(row.passwordHash, cur))) redirect("/admin/profile?err=" + encodeURIComponent("رمز فعلی درست نیست."));
  if (pw.length < 10) redirect("/admin/profile?err=" + encodeURIComponent("رمز تازه باید حداقل ۱۰ نویسه باشد."));
  if (pw !== String(fd.get("password2") || "")) redirect("/admin/profile?err=" + encodeURIComponent("تکرار رمز یکی نیست."));
  await db.update(schema.admins).set({ passwordHash: await hashPassword(pw) }).where(eq(schema.admins.id, a.id));
  // بستن نشست‌های دیگر (دستگاه‌های دیگر)
  await db.delete(schema.sessions).where(and(eq(schema.sessions.kind, "admin"), eq(schema.sessions.userId, a.id), ne(schema.sessions.id, await currentSessionId("admin"))));
  redirect("/admin/profile?ok=" + encodeURIComponent("رمز عوض شد و دستگاه‌های دیگر خارج شدند."));
}

async function enable2fa(fd: FormData) {
  "use server";
  const a = await getAdmin();
  if (!a) redirect("/admin/login");
  const secret = readToken(String(fd.get("t") || ""));
  const step = secret ? verifyTotp(secret, String(fd.get("code") || "")) : 0;
  if (!secret || !step) redirect("/admin/profile?err=" + encodeURIComponent("کد درست نیست؛ دوباره از اپ کد تازه را وارد کنید."));
  const db = await getDb();
  await db.update(schema.admins).set({ totpSecret: sealSecret(secret), totpLastStep: step }).where(eq(schema.admins.id, a.id));
  await logAdmin(a.id, "2fa.enable");
  redirect("/admin/profile?ok=" + encodeURIComponent("ورود دومرحله‌ای روشن شد. از این به بعد پس از رمز، کد اپ هم خواسته می‌شود."));
}

async function disable2fa(fd: FormData) {
  "use server";
  const a = await getAdmin();
  if (!a) redirect("/admin/login");
  const secret = openSecret(a.totpSecret);
  if (!secret || !verifyTotp(secret, String(fd.get("code") || ""), a.totpLastStep)) redirect("/admin/profile?err=" + encodeURIComponent("کد درست نیست."));
  const db = await getDb();
  await db.update(schema.admins).set({ totpSecret: "", totpLastStep: 0 }).where(eq(schema.admins.id, a.id));
  await logAdmin(a.id, "2fa.disable");
  redirect("/admin/profile?ok=" + encodeURIComponent("ورود دومرحله‌ای خاموش شد."));
}

export default async function Profile({ searchParams }: { searchParams: SP }) {
  const me = await requireAdmin();
  const secret = me.totpSecret ? "" : newSecret();
  const qr = secret ? await QRCode.toDataURL(otpauthUrl(secret, me.username), { margin: 1, width: 220 }) : "";
  return (
    <>
      <div className="ad-top"><h1>رمز من</h1></div>
      <Flash sp={await searchParams} />
      <form action={change} className="box" style={{ display: "grid", gap: 12, maxWidth: 420 }}>
        <label className="f">رمز فعلی<input className="in ltr" type="password" name="current" autoComplete="current-password" required /></label>
        <label className="f">رمز تازه (حداقل ۱۰ نویسه)<input className="in ltr" type="password" name="password" autoComplete="new-password" required /></label>
        <label className="f">تکرار رمز تازه<input className="in ltr" type="password" name="password2" autoComplete="new-password" required /></label>
        <div><button className="btn">تغییر رمز</button></div>
      </form>
      <div className="box" style={{ maxWidth: 520 }}>
        <h2>ورود دومرحله‌ای</h2>
        {me.totpSecret ? (
          <form action={disable2fa} style={{ display: "grid", gap: 10 }}>
            <p className="msg ok" style={{ margin: 0 }}>روشن است. ورود به پنل بدون گوشی شما ممکن نیست.</p>
            <label className="f">برای خاموش کردن، کد فعلی اپ<input className="in ltr" name="code" inputMode="numeric" maxLength={7} required /></label>
            <div><button className="btn bad">خاموش کردن</button></div>
          </form>
        ) : (
          <form action={enable2fa} style={{ display: "grid", gap: 10 }}>
            <p className="note" style={{ margin: 0 }}>اگر رمز شما لو برود، بدون گوشی‌تان هیچ‌کس وارد پنل نمی‌شود. اپ <b>Google Authenticator</b> یا <b>Microsoft Authenticator</b> را نصب کنید، این کد را اسکن کنید و عدد ۶ رقمی را وارد کنید.</p>
            <img src={qr} alt="QR" width={220} height={220} style={{ background: "#fff", padding: 6, borderRadius: 8 }} />
            <p className="note" style={{ margin: 0 }}>یا کلید را دستی وارد کنید: <code className="ltr" style={{ userSelect: "all", letterSpacing: 1 }}>{secret.replace(/(.{4})/g, "$1 ").trim()}</code></p>
            <input type="hidden" name="t" value={signToken(secret, 900)} />
            <label className="f">کد ۶ رقمی اپ<input className="in ltr" name="code" inputMode="numeric" maxLength={7} required /></label>
            <div><button className="btn">روشن کردن</button></div>
            <p className="note" style={{ margin: 0 }}>اگر گوشی را گم کردید: مالک در «مدیران» خاموشش می‌کند؛ برای خود مالک، روی سرور: <code className="ltr">admin.sh</code></p>
          </form>
        )}
      </div>
    </>
  );
}
