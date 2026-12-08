/** ثبت نظر از لینک پیامک (/review/<کد>): امتیاز، متن، اندازه و تا ۳ عکس. منتظر تأیید مدیر می‌ماند. */
import { and, eq } from "drizzle-orm";
import { clientInfo, rateLimited } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { forbidden, json, sameOrigin } from "@/lib/http";
import { saveUpload } from "@/lib/media";

export const runtime = "nodejs";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return forbidden();
  const { ip } = await clientInfo();
  if (await rateLimited(`rv:${ip}`, 20, 3600)) return json({ ok: false, message: "تعداد درخواست‌ها زیاد است؛ کمی بعد تلاش کنید." }, 429);
  const fd = await req.formData();
  const token = String(fd.get("token") || "").slice(0, 40);
  const productId = Number(fd.get("productId"));
  const rating = Math.round(Number(fd.get("rating")));
  const db = await getDb();
  const o = token ? await db.query.orders.findFirst({ where: eq(schema.orders.reviewToken, token) }) : undefined;
  if (!o) return json({ ok: false, message: "لینک نامعتبر است." }, 404);
  const item = await db.query.orderItems.findFirst({ where: and(eq(schema.orderItems.orderId, o.id), eq(schema.orderItems.productId, productId)) });
  if (!item) return json({ ok: false, message: "این محصول در سفارش شما نیست." }, 400);
  if (!(rating >= 1 && rating <= 5)) return json({ ok: false, message: "لطفاً امتیاز بدهید." }, 400);
  const dup = await db.query.reviews.findFirst({ where: and(eq(schema.reviews.orderId, o.id), eq(schema.reviews.productId, productId)) });
  if (dup) return json({ ok: false, message: "برای این محصول قبلاً نظر داده‌اید. سپاس!" }, 400);
  const images: number[] = [];
  for (const f of fd.getAll("photo").filter((x): x is File => x instanceof File && x.size > 0).slice(0, 3)) {
    if (!/\.(jpe?g|png|webp)$/i.test(f.name) || f.size > 12 * 1048576) return json({ ok: false, message: "عکس باید JPG، PNG یا WebP و کمتر از ۱۲ مگابایت باشد." }, 400);
    try {
      images.push((await saveUpload(f, "عکس مشتری")).id);
    } catch (e) {
      return json({ ok: false, message: e instanceof Error ? e.message : "خطا در عکس" }, 400);
    }
  }
  const fit = String(fd.get("fit") || "");
  await db.insert(schema.reviews).values({
    productId,
    orderId: o.id,
    customerId: o.customerId,
    name: String(fd.get("name") || o.name).trim().slice(0, 60) || "مشتری Aven",
    rating,
    text: String(fd.get("text") || "").trim().slice(0, 2000),
    size: item.size,
    fit: ["small", "true", "large"].includes(fit) ? fit : "",
    images,
  });
  const gift = images.length ? (await (await import("@/lib/settings")).getSetting("marketing")).reviewPhotoCoupon.trim() : "";
  return json({ ok: true, gift, message: gift ? `سپاس از نظر و عکس‌تان! کد هدیهٔ خرید بعدی: ${gift}` : "" });
}
