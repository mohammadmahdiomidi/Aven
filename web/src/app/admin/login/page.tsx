import "@/styles/admin.css";
import { redirect } from "next/navigation";
import { getAdmin } from "@/lib/auth";
import { login, verify2fa } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "ورود به پنل", robots: { index: false } };

const ERR: Record<string, string> = {
  rate: "تلاش‌های زیاد؛ ۱۵ دقیقه بعد دوباره امتحان کنید.",
  code: "کد درست نیست. کد تازهٔ اپ را وارد کنید.",
  expired: "زمان وارد کردن کد تمام شد؛ دوباره وارد شوید.",
  "1": "نام کاربری یا رمز درست نیست.",
};

export default async function Login({ searchParams }: { searchParams: Promise<{ e?: string; step?: string }> }) {
  if (await getAdmin()) redirect("/admin");
  const { e, step } = await searchParams;
  return (
    <div className="login">
      {step === "2" ? (
        <form action={verify2fa}>
          <div className="brand">Aven</div>
          <p className="note" style={{ textAlign: "center", margin: 0 }}>ورود دومرحله‌ای</p>
          {e && <div className="msg err">{ERR[e] ?? ERR["1"]}</div>}
          <label className="f">کد ۶ رقمی اپ (Google Authenticator و…)<input className="in ltr" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" maxLength={7} required autoFocus style={{ fontSize: 22, letterSpacing: 6, textAlign: "center" }} /></label>
          <button className="btn" type="submit">تأیید</button>
          <a className="note" href="/admin/login" style={{ textAlign: "center" }}>بازگشت</a>
        </form>
      ) : (
        <form action={login}>
          <div className="brand">Aven</div>
          <p className="note" style={{ textAlign: "center", margin: 0 }}>پنل مدیریت</p>
          {e && <div className="msg err">{ERR[e] ?? ERR["1"]}</div>}
          <label className="f">نام کاربری<input className="in ltr" name="username" autoComplete="username" required autoFocus /></label>
          <label className="f">رمز عبور<input className="in ltr" name="password" type="password" autoComplete="current-password" required /></label>
          <button className="btn" type="submit">ورود</button>
        </form>
      )}
    </div>
  );
}
