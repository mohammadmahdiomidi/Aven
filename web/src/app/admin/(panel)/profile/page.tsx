import { and, eq, ne } from "drizzle-orm";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin";
import { currentSessionId, getAdmin, hashPassword, verifyPassword } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { Flash, type SP } from "@/components/admin/Flash";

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

export default async function Profile({ searchParams }: { searchParams: SP }) {
  await requireAdmin();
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
    </>
  );
}
