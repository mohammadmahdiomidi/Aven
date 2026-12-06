import "@/styles/admin.css";
import { redirect } from "next/navigation";
import { getAdmin } from "@/lib/auth";
import { login } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "ورود به پنل", robots: { index: false } };

export default async function Login({ searchParams }: { searchParams: Promise<{ e?: string }> }) {
  if (await getAdmin()) redirect("/admin");
  const { e } = await searchParams;
  return (
    <div className="login">
      <form action={login}>
        <div className="brand">Aven</div>
        <p className="note" style={{ textAlign: "center", margin: 0 }}>پنل مدیریت</p>
        {e && <div className="msg err">{e === "rate" ? "تلاش‌های زیاد؛ ۱۵ دقیقه بعد دوباره امتحان کنید." : "نام کاربری یا رمز درست نیست."}</div>}
        <label className="f">نام کاربری<input className="in ltr" name="username" autoComplete="username" required autoFocus /></label>
        <label className="f">رمز عبور<input className="in ltr" name="password" type="password" autoComplete="current-password" required /></label>
        <button className="btn" type="submit">ورود</button>
      </form>
    </div>
  );
}
