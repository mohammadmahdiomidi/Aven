/**
 * محاسبهٔ سبد خرید روی سرور (منبع درست قیمت؛ مرورگر فقط شناسه و تعداد می‌فرستد).
 * - قیمت و موجودی هر ردیف از دیتابیس
 * - کد تخفیف: درصدی با سقف، مبلغ ثابت، حداقل خرید، بازهٔ زمانی، سقف استفاده، «فقط خرید اول»، ارسال رایگان
 * - روش‌های ارسال بر اساس استان؛ ارسال رایگان بالای آستانه (بعد از تخفیف)
 * - مالیات بر ارزش افزوده داخل قیمت: سهم = مبلغ × نرخ ÷ (۱۰۰ + نرخ)
 */
import "server-only";
import { and, asc, eq, inArray, or, sql } from "drizzle-orm";
import { getDb, schema } from "./db";
import { getMediaMap, imageUrl } from "./media";
import { getSetting } from "./settings";

export type CartInput = { variantId: number; qty: number }[];

export type PricedLine = {
  variantId: number;
  productId: number;
  slug: string;
  name: string;
  size: string;
  color: string;
  price: number;
  qty: number;
  maxQty: number;
  image: string;
  lineTotal: number;
  problem: string;
};

export type ShippingOption = { id: number; name: string; description: string; cost: number; free: boolean };

export type Pricing = {
  lines: PricedLine[];
  subtotal: number;
  discount: number;
  coupon: string;
  couponMessage: string;
  shipping: ShippingOption[];
  shippingId: number | null;
  shippingCost: number;
  total: number;
  vat: number;
  freeShippingOver: number;
  ok: boolean;
};

export async function priceCart(
  input: CartInput,
  opts: { coupon?: string; province?: string; shippingId?: number | null; customerId?: number | null; mobile?: string } = {},
): Promise<Pricing> {
  const db = await getDb();
  const shop = await getSetting("shop");
  const ids = [...new Set(input.map((i) => Number(i.variantId)).filter((n) => Number.isInteger(n) && n > 0))].slice(0, 50);
  const vars = ids.length
    ? await db
        .select({ v: schema.variants, p: schema.products, c: schema.colors })
        .from(schema.variants)
        .innerJoin(schema.products, eq(schema.variants.productId, schema.products.id))
        .leftJoin(schema.colors, eq(schema.variants.colorId, schema.colors.id))
        .where(inArray(schema.variants.id, ids))
    : [];
  const media = await getMediaMap(vars.map((x) => x.p.images[0]));

  const lines: PricedLine[] = [];
  for (const item of input) {
    const row = vars.find((x) => x.v.id === Number(item.variantId));
    if (!row) continue;
    const qty = Math.max(1, Math.min(10, Math.floor(Number(item.qty) || 1)));
    const price = row.v.price ?? row.p.price;
    const available = row.p.status === "active" && row.v.isActive;
    const problem = !available ? "این محصول دیگر موجود نیست" : row.v.stock <= 0 ? "ناموجود" : qty > row.v.stock ? `فقط ${row.v.stock} عدد موجود است` : "";
    lines.push({
      variantId: row.v.id,
      productId: row.p.id,
      slug: row.p.slug,
      name: row.p.name,
      size: row.v.size,
      color: row.c?.name ?? "",
      price,
      qty,
      maxQty: Math.max(0, Math.min(10, row.v.stock)),
      image: imageUrl(media.get(row.p.images[0]), 400),
      lineTotal: price * qty,
      problem,
    });
  }
  const subtotal = lines.reduce((a, l) => a + l.lineTotal, 0);

  // کد تخفیف
  let discount = 0;
  let couponMessage = "";
  let couponCode = "";
  let freeShipCoupon = false;
  if (opts.coupon) {
    const code = opts.coupon.trim().toUpperCase();
    const c = await db.query.coupons.findFirst({ where: eq(schema.coupons.code, code) });
    const now = Date.now();
    if (!c || !c.isActive) couponMessage = "این کد معتبر نیست.";
    else if (c.startsAt && c.startsAt.getTime() > now) couponMessage = "زمان استفاده از این کد هنوز نرسیده است.";
    else if (c.endsAt && c.endsAt.getTime() < now) couponMessage = "مهلت این کد تمام شده است.";
    else if (c.usageLimit && c.usedCount >= c.usageLimit) couponMessage = "ظرفیت این کد تمام شده است.";
    else if (c.minSubtotal && subtotal < c.minSubtotal) couponMessage = `این کد برای خرید بالای ${c.minSubtotal.toLocaleString("fa-IR")} تومان است.`;
    else {
      let blocked = "";
      const paid = ["paid", "processing", "shipped", "delivered"];
      const who = [opts.customerId ? eq(schema.orders.customerId, opts.customerId) : undefined, opts.mobile ? eq(schema.orders.mobile, opts.mobile) : undefined].filter(Boolean);
      if ((c.firstOrderOnly || c.perCustomerLimit) && who.length) {
        const prev = await db
          .select({ n: sql<number>`count(*)::int`, used: sql<number>`count(*) filter (where ${schema.orders.couponCode} = ${code})::int` })
          .from(schema.orders)
          .where(and(inArray(schema.orders.status, paid), or(...(who as never[]))));
        if (c.firstOrderOnly && Number(prev[0]?.n) > 0) blocked = "این کد فقط برای اولین خرید است.";
        else if (c.perCustomerLimit && Number(prev[0]?.used) >= c.perCustomerLimit) blocked = "شما قبلاً از این کد استفاده کرده‌اید.";
      }
      if (blocked) couponMessage = blocked;
      else {
        discount = c.type === "percent" ? Math.floor((subtotal * c.amount) / 100) : c.amount;
        if (c.type === "percent" && c.maxDiscount) discount = Math.min(discount, c.maxDiscount);
        discount = Math.min(discount, subtotal);
        couponCode = code;
        freeShipCoupon = c.freeShipping;
        couponMessage = c.description || "کد تخفیف اعمال شد.";
      }
    }
  }

  // ارسال
  const methods = await db.query.shippingMethods.findMany({ where: eq(schema.shippingMethods.isActive, true), orderBy: [asc(schema.shippingMethods.sort)] });
  const afterDiscount = subtotal - discount;
  const freeByAmount = shop.freeShippingOver > 0 && afterDiscount >= shop.freeShippingOver;
  const shipping = methods
    .filter((m) => m.provinces === "all" || !opts.province || m.provinces.split(/[,،]/).map((s) => s.trim()).includes(opts.province))
    .map((m) => {
      const free = freeShipCoupon || (m.freeEligible && freeByAmount);
      return { id: m.id, name: m.name, description: m.description, cost: free ? 0 : m.cost, free };
    });
  const chosen = shipping.find((s) => s.id === opts.shippingId) ?? shipping[0] ?? null;
  const shippingCost = lines.length && chosen ? chosen.cost : 0;
  const total = Math.max(0, afterDiscount + shippingCost);
  const vat = shop.vatRate > 0 ? Math.round((total * shop.vatRate) / (100 + shop.vatRate)) : 0;

  return {
    lines,
    subtotal,
    discount,
    coupon: couponCode,
    couponMessage,
    shipping,
    shippingId: chosen?.id ?? null,
    shippingCost,
    total,
    vat,
    freeShippingOver: shop.freeShippingOver,
    ok: lines.length > 0 && lines.every((l) => !l.problem) && !!chosen,
  };
}

