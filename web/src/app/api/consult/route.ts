/** رزرو مشاورهٔ تصویری. */
import { clientInfo, rateLimited } from "@/lib/auth";
import { book } from "@/lib/consult";
import { normalizeMobile } from "@/lib/format";
import { body, forbidden, json, sameOrigin } from "@/lib/http";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return forbidden();
  const { ip } = await clientInfo();
  if (await rateLimited(`cb:${ip}`, 6, 3600)) return json({ ok: false, message: "تعداد درخواست‌ها زیاد است." }, 429);
  const b = await body<{ at: string; name: string; mobile: string; topic?: string; productId?: number }>(req);
  const mobile = normalizeMobile(b.mobile || "");
  if ((b.name || "").trim().length < 2) return json({ ok: false, message: "نام خود را وارد کنید." }, 400);
  if (!mobile) return json({ ok: false, message: "شمارهٔ موبایل درست نیست." }, 400);
  if (!b.at || Number.isNaN(new Date(b.at).getTime())) return json({ ok: false, message: "زمان را انتخاب کنید." }, 400);
  const r = await book({ at: b.at, name: b.name.trim().slice(0, 60), mobile, topic: (b.topic || "").trim().slice(0, 300), productId: Number(b.productId) || null });
  return json(r, r.ok ? 200 : 409);
}
