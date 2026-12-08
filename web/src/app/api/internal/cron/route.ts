/**
 * کارهای زمان‌بندی‌شده؛ فقط تایمرهای خود سرور (توکن از APP_SECRET):
 *   POST /api/internal/cron?task=every15   یادآوری سبد + درخواست نظر
 *   POST /api/internal/cron?task=daily     گزارش روزانه به مدیران
 *   POST /api/internal/cron?task=down&minutes=N   سایت N دقیقه از دسترس خارج بود (از ناظر سرور)
 * scripts/server/install.sh نشانی و توکن را برای تایمرها آماده می‌کند (node scripts/cron.mjs).
 */
import { cartReminders, checkCronToken, dailyReport, notifyAdmins, reviewRequests } from "@/lib/jobs";
import { getSetting } from "@/lib/settings";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!checkCronToken(req.headers.get("x-aven-cron"))) return new Response("forbidden", { status: 403 });
  const url = new URL(req.url);
  const task = url.searchParams.get("task");
  try {
    if (task === "every15") {
      const { consultReminders } = await import("@/lib/consult");
      const { overdueAlert, failedPaymentReminders } = await import("@/lib/jobs");
      return Response.json({ ok: true, carts: await cartReminders(), failed: await failedPaymentReminders(), reviews: await reviewRequests(), consult: await consultReminders(), overdue: await overdueAlert() });
    }
    if (task === "daily") {
      const { birthdayGreetings, digipayDeliveries } = await import("@/lib/jobs");
      const birthdays = await birthdayGreetings();
      const digipay = await digipayDeliveries().catch(() => -1);
      return Response.json({ ok: true, birthdays, digipay, report: await dailyReport(url.searchParams.get("force") === "1") });
    }
    if (task === "down") {
      const min = Math.max(1, Number(url.searchParams.get("minutes")) || 1);
      if ((await getSetting("alerts")).downAlerts) await notifyAdmins(`سایت حدود ${min.toLocaleString("fa-IR")} دقیقه از دسترس خارج بود و دوباره راه‌اندازی شد.`);
      return Response.json({ ok: true });
    }
    return Response.json({ ok: false, message: "unknown task" }, { status: 400 });
  } catch (e) {
    return Response.json({ ok: false, message: e instanceof Error ? e.message : "error" }, { status: 500 });
  }
}
