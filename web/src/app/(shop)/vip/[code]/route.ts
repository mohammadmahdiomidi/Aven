/** لینک فروش خصوصی: /vip/<کد> — اگر کد درست باشد، دسترسی ۳۰ روزه و رفتن به محصولات خصوصی. */
import { cookies } from "next/headers";
import { getSetting } from "@/lib/settings";
import { VIP_COOKIE, vipCookieValue } from "@/lib/vip";

export async function GET(req: Request, { params }: { params: Promise<{ code: string }> }) {
  const site = (process.env.SITE_URL || new URL(req.url).origin).replace(/\/$/, "");
  const ps = await getSetting("privateSale");
  const code = decodeURIComponent((await params).code);
  if (!ps.accessCode || code !== ps.accessCode) return Response.redirect(`${site}/shop`, 303);
  (await cookies()).set(VIP_COOKIE, vipCookieValue(code), { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 30 * 86400 });
  return Response.redirect(`${site}/shop?view=private`, 303);
}
