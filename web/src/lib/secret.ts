/** کلید محرمانهٔ برنامه (APP_SECRET). در محیط اصلی بدون آن برنامه اجرا نمی‌شود. */
export function appSecret() {
  const s = process.env.APP_SECRET || "";
  if (s.length >= 32) return s;
  if (process.env.NODE_ENV === "production") throw new Error("APP_SECRET (حداقل ۳۲ کاراکتر) در /etc/aven/aven.env تنظیم نشده است");
  return "development-only-secret-not-for-production";
}
