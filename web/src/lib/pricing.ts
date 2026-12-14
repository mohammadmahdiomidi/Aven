/**
 * محاسبهٔ سبد خرید روی سرور (منبع درست قیمت؛ مرورگر فقط شناسه و تعداد می‌فرستد).
 * - قیمت و موجودی هر ردیف از دیتابیس
 * - کد تخفیف: درصدی با سقف، مبلغ ثابت، حداقل خرید، بازهٔ زمانی، سقف استفاده، «فقط خرید اول»، ارسال رایگان
 * - روش‌های ارسال بر اساس استان؛ ارسال رایگان بالای آستانه (بعد از تخفیف)
 * - مالیات بر ارزش افزوده داخل قیمت: سهم = مبلغ × نرخ ÷ (۱۰۰ + نرخ)
 */
import "server-only";
import { calendar, servesDestination, estimateDelivery } from "./business-days";
import { and, asc, eq, inArray, or, sql } from "drizzle-orm";
import { getDb, schema } from "./db";
import { getMediaMap, imageUrl } from "./media";
import { getSetting } from "./settings";
import { canSee, vipAccess } from "./vip";

/** کد کارت هدیه: حروف بزرگ، ارقام لاتین، بدون فاصله. */
export const normalizeGiftCode = (s: string) =>
  s.replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/^(AVEN)?(.{4})(.{4})(.{4})?$/, (_m, _a, b, c, d) => `AVEN-${b}-${c}${d ? `-${d}` : ""}`);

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
  gift?: boolean; // هدیهٔ تخفیف خودکار (رایگان)
  categoryId?: number | null;
};

export type ShippingOption = { estimate: ReturnType<typeof estimateDelivery>; id: number; name: string; description: string; cost: number; free: boolean };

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
  giftCard: string; // کد کارت هدیهٔ اعمال‌شده
  giftCardAmount: number; // مبلغی که از کارت کم می‌شود (از total کم شده)
  giftCardMessage: string;
  promoDiscount: number; // تخفیف خودکار
  promoName: string;
  refDiscount: number; // تخفیف خرید اول دوستِ دعوت‌شده
  referrerId: number | null;
  ok: boolean;
};

export async function priceCart(
  input: CartInput,
  opts: { coupon?: string; province?: string; city?: string; shippingId?: number | null; customerId?: number | null; mobile?: string; giftCard?: string; ref?: string } = {},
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

  const access = vars.some((x) => x.p.exclusiveUntil) ? await vipAccess() : { all: true, tiers: [] };
  const lines: PricedLine[] = [];
  for (const item of input) {
    const row = vars.find((x) => x.v.id === Number(item.variantId));
    if (!row) continue;
    const qty = Math.max(1, Math.min(10, Math.floor(Number(item.qty) || 1)));
    const price = row.v.price ?? row.p.price;
    const available = row.p.status === "active" && row.v.isActive && canSee(access, row.p);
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
      categoryId: row.p.categoryId,
    });
  }
  const subtotal = lines.reduce((a, l) => a + l.lineTotal, 0);

  // تخفیف خودکار: بهترین تخفیف درصدی + هدیهٔ رایگان (بدون کد)
  let promoDiscount = 0;
  let promoName = "";
  const nowD = new Date();
  const promos = lines.length
    ? (await db.query.promotions.findMany({ where: eq(schema.promotions.isActive, true) })).filter(
        (x) => (!x.startsAt || x.startsAt <= nowD) && (!x.endsAt || x.endsAt > nowD),
      )
    : [];
  for (const pr of promos.filter((x) => x.type === "percent" && x.percent > 0)) {
    const el = lines.filter((l) => !pr.categoryId || l.categoryId === pr.categoryId);
    const q = el.reduce((a, l) => a + l.qty, 0);
    const sub = el.reduce((a, l) => a + l.lineTotal, 0);
    if (!el.length || q < pr.minQty || sub < pr.minSubtotal) continue;
    const d = Math.floor((sub * Math.min(90, pr.percent)) / 100);
    if (d > promoDiscount) {
      promoDiscount = d;
      promoName = pr.name;
    }
  }
  const names: string[] = promoName ? [promoName] : [];
  for (const pr of promos.filter((x) => x.type === "gift" && x.giftVariantId)) {
    if (subtotal < pr.minSubtotal) continue;
    const g = await db
      .select({ v: schema.variants, p: schema.products, c: schema.colors })
      .from(schema.variants)
      .innerJoin(schema.products, eq(schema.variants.productId, schema.products.id))
      .leftJoin(schema.colors, eq(schema.variants.colorId, schema.colors.id))
      .where(eq(schema.variants.id, pr.giftVariantId!));
    if (!g[0] || g[0].v.stock <= 0 || !g[0].v.isActive) continue;
    const gm = await getMediaMap([g[0].p.images[0]]);
    lines.push({
      variantId: g[0].v.id,
      productId: g[0].p.id,
      slug: g[0].p.slug,
      name: `${g[0].p.name} (هدیه)`,
      size: g[0].v.size,
      color: g[0].c?.name ?? "",
      price: 0,
      qty: 1,
      maxQty: 1,
      image: imageUrl(gm.get(g[0].p.images[0]), 400),
      lineTotal: 0,
      problem: "",
      gift: true,
    });
    names.push(pr.name);
  }
  promoName = names.join("، ");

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
        const base = subtotal - promoDiscount;
        discount = c.type === "percent" ? Math.floor((base * c.amount) / 100) : c.amount;
        if (c.type === "percent" && c.maxDiscount) discount = Math.min(discount, c.maxDiscount);
        discount = Math.min(discount, base);
        couponCode = code;
        freeShipCoupon = c.freeShipping;
        couponMessage = c.description || "کد تخفیف اعمال شد.";
      }
    }
  }

  // دعوت از دوستان: فقط اولین خرید، بدون کد تخفیف، نه برای خود دعوت‌کننده
  let refDiscount = 0;
  let referrerId: number | null = null;
  if (opts.ref && !couponCode && lines.length) {
    const rs = await getSetting("referral");
    const owner = rs.enabled ? await db.query.customers.findFirst({ where: eq(schema.customers.refCode, opts.ref.toUpperCase()) }) : undefined;
    if (owner && owner.mobile !== opts.mobile && owner.id !== opts.customerId) {
      const who = [opts.customerId ? eq(schema.orders.customerId, opts.customerId) : undefined, opts.mobile ? eq(schema.orders.mobile, opts.mobile) : undefined].filter(Boolean);
      const prev = who.length
        ? await db.select({ n: sql<number>`count(*)::int` }).from(schema.orders).where(and(inArray(schema.orders.status, ["paid", "processing", "shipped", "delivered"]), or(...(who as never[]))))
        : [{ n: 0 }];
      if (Number(prev[0]?.n) === 0) {
        refDiscount = Math.min(Math.floor(((subtotal - promoDiscount) * rs.friendPercent) / 100), rs.friendMax || Infinity, subtotal - promoDiscount);
        referrerId = owner.id;
      }
    }
  }

  // ارسال
  const methods = await db.query.shippingMethods.findMany({ where: eq(schema.shippingMethods.isActive, true), orderBy: [asc(schema.shippingMethods.sort)] });
  const afterDiscount = subtotal - promoDiscount - refDiscount - discount;
  const freeByAmount = shop.freeShippingOver > 0 && afterDiscount >= shop.freeShippingOver;
  const working = calendar(shop.holidays);
  const nowShipping = new Date();
  const shipping = methods
    .filter((m) => servesDestination(m, opts.province ?? "", opts.city ?? "", nowShipping, working))
    .map((m) => {
      const free = freeShipCoupon || (m.freeEligible && freeByAmount);
      const range = m.cutoffHour ? [0,0] : m.minDays && m.maxDays ? [m.minDays,m.maxDays]
        : !m.description && shop.deliveryMax > 0 ? [shop.deliveryMin,shop.deliveryMax] : null;
      const estimate = range ? estimateDelivery(nowShipping, range[0], range[1], working) : null;
      return { estimate, id: m.id, name: m.name, description: m.description, cost: free ? 0 : m.cost, free };
    });
  const chosen = shipping.find((s) => s.id === opts.shippingId) ?? shipping[0] ?? null;
  const shippingCost = lines.length && chosen ? chosen.cost : 0;
  const gross = Math.max(0, afterDiscount + shippingCost);
  // مالیات روی ارزش کالا/خدمت است؛ کارت هدیه فقط روش پرداخت است، پس پیش از کسر کارت حساب می‌شود.
  const vat = shop.vatRate > 0 ? Math.round((gross * shop.vatRate) / (100 + shop.vatRate)) : 0;

  // کارت هدیه
  let giftCard = "";
  let giftCardAmount = 0;
  let giftCardMessage = "";
  if (opts.giftCard?.trim()) {
    const code = normalizeGiftCode(opts.giftCard);
    const g = await db.query.giftCards.findFirst({ where: eq(schema.giftCards.code, code) });
    if (!g || !g.isActive) giftCardMessage = "کارت هدیه معتبر نیست.";
    else if (g.expiresAt && g.expiresAt.getTime() < Date.now()) giftCardMessage = "اعتبار این کارت هدیه تمام شده است.";
    else if (g.balance <= 0) giftCardMessage = "موجودی این کارت هدیه صفر است.";
    else {
      giftCard = code;
      giftCardAmount = Math.min(g.balance, gross);
      giftCardMessage = `${giftCardAmount.toLocaleString("fa-IR")} تومان از کارت هدیه کم شد${g.balance > giftCardAmount ? `؛ مانده: ${(g.balance - giftCardAmount).toLocaleString("fa-IR")} تومان` : ""}.`;
    }
  }
  const total = gross - giftCardAmount;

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
    giftCard,
    giftCardAmount,
    giftCardMessage,
    promoDiscount,
    promoName,
    refDiscount,
    referrerId,
    ok: lines.length > 0 && lines.every((l) => !l.problem) && !!chosen,
  };
}

