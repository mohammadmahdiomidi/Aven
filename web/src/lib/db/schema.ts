/**
 * ساختار دیتابیس Aven (PostgreSQL، با Drizzle ORM).
 *
 * قیمت‌ها همه به «تومان» و عدد صحیح (bigint → number) ذخیره می‌شوند.
 * بعد از هر تغییر در این فایل: `npm run db:generate` تا فایل مهاجرت SQL در پوشهٔ drizzle ساخته شود.
 * توضیح جدول‌ها: docs/web/DATABASE.md
 */
import {
  bigint,
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

/** اطلاعات خریدار برای فاکتور رسمی. person = حقیقی، company = حقوقی */
export type Billing = {
  type?: "person" | "company";
  name?: string; // نام و نام خانوادگی یا نام شرکت
  nationalCode?: string; // کد ملی (حقیقی، ۱۰ رقم)
  nationalId?: string; // شناسهٔ ملی (حقوقی، ۱۱ رقم)
  economicCode?: string; // کد اقتصادی
  registrationNo?: string; // شمارهٔ ثبت (حقوقی)
  postcode?: string;
  address?: string;
  phone?: string;
};

export type Measure = { size: string; length?: number; shoulder?: number; bust?: number; waist?: number; hip?: number; sleeve?: number };

const money = (name: string) => bigint(name, { mode: "number" });
const created = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updated = () => timestamp("updated_at", { withTimezone: true }).notNull().defaultNow();

/* ---------- تنظیمات (همهٔ متن‌ها و گزینه‌های قابل ویرایش از پنل) ---------- */
export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedAt: updated(),
});

/* ---------- مدیران پنل ---------- */
export const admins = pgTable("admins", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  name: text("name").notNull().default(""),
  passwordHash: text("password_hash").notNull(),
  // owner: همه‌چیز | manager: همه‌چیز جز مدیران و تنظیمات حساس | staff: سفارش‌ها و موجودی
  role: text("role").notNull().default("manager"),
  totpSecret: text("totp_secret").notNull().default(""), // ورود دومرحله‌ای (base32)؛ خالی = خاموش
  totpLastStep: integer("totp_last_step").notNull().default(0), // جلوگیری از استفادهٔ دوبارهٔ یک کد
  isActive: boolean("is_active").notNull().default(true),
  lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
  createdAt: created(),
});

/* ---------- مشتری‌ها ---------- */
export const customers = pgTable(
  "customers",
  {
    id: serial("id").primaryKey(),
    mobile: text("mobile").notNull().unique(),
    name: text("name").notNull().default(""),
    email: text("email").notNull().default(""),
    // اندازه‌های بدن: { h, b, w, hp } به سانتی‌متر
    sizes: jsonb("sizes").$type<{ h?: number; b?: number; w?: number; hp?: number }>().notNull().default({}),
    wishlist: jsonb("wishlist").$type<number[]>().notNull().default([]),
    note: text("note").notNull().default(""),
    birthday: text("birthday").notNull().default(""), // ماه و روز شمسی «MM-DD»
    billing: jsonb("billing").$type<Billing>().notNull().default({}), // اطلاعات فاکتور رسمی (حساب من)
    birthdaySentYear: integer("birthday_sent_year"), // سال شمسی آخرین پیامک تولد
    refCode: text("ref_code"), // کد دعوت اختصاصی
    createdAt: created(),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
  },
  (t) => [index("customers_created_idx").on(t.createdAt), uniqueIndex("customers_ref_idx").on(t.refCode)],
);

export const addresses = pgTable("addresses", {
  id: serial("id").primaryKey(),
  customerId: integer("customer_id").notNull().references(() => customers.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  mobile: text("mobile").notNull(),
  province: text("province").notNull(),
  city: text("city").notNull(),
  address: text("address").notNull(),
  postcode: text("postcode").notNull(),
  isDefault: boolean("is_default").notNull().default(false),
  createdAt: created(),
});

/* ---------- نشست‌ها (ورود مشتری و مدیر) ---------- */
export const sessions = pgTable(
  "sessions",
  {
    id: text("id").primaryKey(), // SHA-256 توکن کوکی؛ خود توکن ذخیره نمی‌شود
    kind: text("kind").notNull(), // admin | customer
    userId: integer("user_id").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    ip: text("ip").notNull().default(""),
    userAgent: text("user_agent").notNull().default(""),
    createdAt: created(),
  },
  (t) => [index("sessions_user_idx").on(t.kind, t.userId)],
);

export const otpCodes = pgTable("otp_codes", {
  mobile: text("mobile").primaryKey(),
  codeHash: text("code_hash").notNull(),
  tries: integer("tries").notNull().default(0),
  sentAt: timestamp("sent_at", { withTimezone: true }).notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});

export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  count: integer("count").notNull(),
  resetAt: timestamp("reset_at", { withTimezone: true }).notNull(),
});

/* ---------- رسانه (عکس، فیلم، مدل سه‌بعدی) ---------- */
export const media = pgTable("media", {
  id: serial("id").primaryKey(),
  kind: text("kind").notNull(), // image | video | model
  // مسیر نسبی در UPLOAD_DIR
  path: text("path").notNull(),
  // برای عکس: اندازه‌های WebP ساخته‌شده { "400": "path", "800": "path", ... }
  variants: jsonb("variants").$type<Record<string, string>>().notNull().default({}),
  originalName: text("original_name").notNull().default(""),
  mime: text("mime").notNull(),
  size: integer("size").notNull().default(0),
  width: integer("width"),
  height: integer("height"),
  alt: text("alt").notNull().default(""),
  createdAt: created(),
});

/* ---------- کاتالوگ ---------- */
export const categories = pgTable("categories", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  bannerId: integer("banner_id").references(() => media.id, { onDelete: "set null" }),
  icon: text("icon").notNull().default("party"), // آیکون دایرهٔ صفحهٔ اول
  sort: integer("sort").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  seoTitle: text("seo_title").notNull().default(""),
  seoDescription: text("seo_description").notNull().default(""),
});

export const colors = pgTable("colors", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  hex: text("hex").notNull(),
  sort: integer("sort").notNull().default(0),
});

export const products = pgTable(
  "products",
  {
    id: serial("id").primaryKey(),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    categoryId: integer("category_id").references(() => categories.id, { onDelete: "set null" }),
    status: text("status").notNull().default("draft"), // draft | active | archived
    price: money("price").notNull(),
    compareAtPrice: money("compare_at_price"), // قیمت قبل از حراج (خط‌خورده)
    shortDescription: text("short_description").notNull().default(""),
    description: text("description").notNull().default(""), // HTML از ویرایشگر پنل
    care: text("care").notNull().default(""),
    isNew: boolean("is_new").notNull().default(false),
    hasSizes: boolean("has_sizes").notNull().default(true),
    images: jsonb("images").$type<number[]>().notNull().default([]), // ترتیب نمایش؛ اولی = عکس اصلی
    spin: jsonb("spin").$type<number[]>().notNull().default([]), // فریم‌های ۳۶۰ به ترتیب
    videoId: integer("video_id").references(() => media.id, { onDelete: "set null" }),
    modelId: integer("model_id").references(() => media.id, { onDelete: "set null" }),
    modelIosId: integer("model_ios_id").references(() => media.id, { onDelete: "set null" }),
    related: jsonb("related").$type<number[]>().notNull().default([]), // «تکمیل استایل»
    exclusiveUntil: timestamp("exclusive_until", { withTimezone: true }), // فروش خصوصی: تا این زمان فقط اعضای ویژه
    exclusiveTier: text("exclusive_tier").notNull().default(""),
    modelInfo: text("model_info").notNull().default(""), // «مدل: قد ۱۷۲، سایز M پوشیده»
    fabric: text("fabric").notNull().default(""), // «ساتن ابریشم» — خلاصهٔ کنار قیمت و فیلتر جنس
    fit: text("fit").notNull().default(""), // «خوش‌فرم، کمی آزاد»
    occasions: jsonb("occasions").$type<string[]>().notNull().default([]), // مناسبت‌ها (از فهرست تنظیمات)
    edition: integer("edition"), // تولید محدود: چند عدد (خالی = نمایش نده)
    look3d: text("look3d").notNull().default(""), // نمای سه‌بعدی ساخته‌شده با کد: «vest:tweed»، «peplum:crepe»، «jacket:sequin»؛ خالی = ندارد
    measurements: jsonb("measurements").$type<Measure[]>().notNull().default([]), // اندازهٔ خود لباس برای هر سایز (سانتی‌متر)
    detailImages: jsonb("detail_images").$type<number[]>().notNull().default([]), // عکس نزدیک پارچه و دوخت // حداقل سطح باشگاه (کلید سطح)؛ خالی = هر عضو با لینک دسترسی
    sort: integer("sort").notNull().default(0),
    seoTitle: text("seo_title").notNull().default(""),
    seoDescription: text("seo_description").notNull().default(""),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [index("products_status_idx").on(t.status, t.sort), index("products_category_idx").on(t.categoryId)],
);

/** هر ترکیب سایز × رنگ یک ردیف با موجودی خودش. محصول بدون سایز/رنگ یک ردیف با size و color خالی دارد. */
// فقط برای گزارش داخلی؛ در دادهٔ محصول فروشگاه یا فاکتور نیست.
export const productCosts = pgTable("product_costs", {
  productId: integer("product_id").primaryKey().references(() => products.id, { onDelete:"cascade" }),
  unitCost: money("unit_cost").notNull(),
  updatedAt: updated(),
});

export const variants = pgTable(
  "variants",
  {
    id: serial("id").primaryKey(),
    productId: integer("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
    size: text("size").notNull().default(""),
    colorId: integer("color_id").references(() => colors.id, { onDelete: "set null" }),
    sku: text("sku").notNull().default(""),
    stock: integer("stock").notNull().default(0),
    price: money("price"), // اگر خالی باشد، قیمت محصول
    isActive: boolean("is_active").notNull().default(true),
  },
  (t) => [uniqueIndex("variants_combo_idx").on(t.productId, t.size, t.colorId)],
);

/* ---------- محتوا ---------- */
export const pages = pgTable("pages", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  content: text("content").notNull().default(""), // HTML
  status: text("status").notNull().default("draft"), // draft | published
  seoDescription: text("seo_description").notNull().default(""),
  updatedAt: updated(),
});

/* ---------- فروش ---------- */
export const coupons = pgTable("coupons", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(), // همیشه با حروف بزرگ
  description: text("description").notNull().default(""),
  type: text("type").notNull(), // percent | fixed
  amount: money("amount").notNull(), // درصد یا تومان
  maxDiscount: money("max_discount"), // سقف تخفیف درصدی
  minSubtotal: money("min_subtotal"),
  startsAt: timestamp("starts_at", { withTimezone: true }),
  endsAt: timestamp("ends_at", { withTimezone: true }),
  usageLimit: integer("usage_limit"),
  perCustomerLimit: integer("per_customer_limit"),
  firstOrderOnly: boolean("first_order_only").notNull().default(false),
  freeShipping: boolean("free_shipping").notNull().default(false),
  usedCount: integer("used_count").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: created(),
});

export const shippingMethods = pgTable("shipping_methods", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  cost: money("cost").notNull(),
  // all: همهٔ استان‌ها | فهرست استان‌ها با کاما (مثلاً «تهران»)
  cities: text("cities").notNull().default(""),
  minDays: integer("min_days"),
  maxDays: integer("max_days"),
  cutoffHour: integer("cutoff_hour").notNull().default(0),
  provinces: text("provinces").notNull().default("all"),
  freeEligible: boolean("free_eligible").notNull().default(true), // مشمول ارسال رایگان بالای آستانه؟
  trackingUrl: text("tracking_url").notNull().default(""), // نشانی رهگیری با {code}، مثل https://tracking.post.ir/?id={code}
  sort: integer("sort").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
});

export const orders = pgTable(
  "orders",
  {
    id: serial("id").primaryKey(),
    number: text("number").notNull().unique(), // مثل AVN-10023
    deliveryEstimate: text("delivery_estimate").notNull().default(""),
    checkoutHash: text("checkout_hash").unique(),
    accessKey: text("access_key").notNull(), // برای دیدن سفارش و فاکتور بدون ورود
    customerId: integer("customer_id").references(() => customers.id, { onDelete: "set null" }),
    // pending_payment | paid | processing | shipped | delivered | cancelled | refunded | failed
    status: text("status").notNull().default("pending_payment"),
    name: text("name").notNull(),
    mobile: text("mobile").notNull(),
    email: text("email").notNull().default(""),
    province: text("province").notNull(),
    city: text("city").notNull(),
    address: text("address").notNull(),
    postcode: text("postcode").notNull(),
    note: text("note").notNull().default(""),
    isGift: boolean("is_gift").notNull().default(false),
    giftNote: text("gift_note").notNull().default(""),
    subtotal: money("subtotal").notNull(),
    discount: money("discount").notNull().default(0),
    shippingCost: money("shipping_cost").notNull().default(0),
    total: money("total").notNull(),
    vat: money("vat").notNull().default(0), // سهم مالیات داخل مبلغ
    couponCode: text("coupon_code").notNull().default(""),
    shippingMethod: text("shipping_method").notNull().default(""),
    gateway: text("gateway").notNull().default(""),
    paymentAuthority: text("payment_authority").notNull().default(""),
    paymentRef: text("payment_ref").notNull().default(""),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    trackingCode: text("tracking_code").notNull().default(""),
    taxId: text("tax_id").notNull().default(""), // شمارهٔ مالیاتی سامانهٔ مودیان
    adminNote: text("admin_note").notNull().default(""),
    stockReduced: boolean("stock_reduced").notNull().default(false),
    channel: text("channel").notNull().default("web"), // web | instagram | phone | store
    giftCardCode: text("gift_card_code").notNull().default(""),
    giftCardAmount: money("gift_card_amount").notNull().default(0), // مبلغ پرداخت‌شده با کارت هدیه (از total کم شده)
    reviewToken: text("review_token").notNull().default(""),
    source: text("source").notNull().default(""), // منبع ورود (utm_source یا ?src=)
    campaign: text("campaign").notNull().default(""),
    referrerId: integer("referrer_id"), // مشتری دعوت‌کننده
    promotion: text("promotion").notNull().default(""), // نام تخفیف خودکار اعمال‌شده
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [index("orders_status_idx").on(t.status, t.createdAt), index("orders_customer_idx").on(t.customerId), index("orders_mobile_idx").on(t.mobile)],
);

export const orderItems = pgTable("order_items", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  productId: integer("product_id").references(() => products.id, { onDelete: "set null" }),
  variantId: integer("variant_id").references(() => variants.id, { onDelete: "set null" }),
  name: text("name").notNull(),
  size: text("size").notNull().default(""),
  color: text("color").notNull().default(""),
  price: money("price").notNull(),
  qty: integer("qty").notNull(),
  image: text("image").notNull().default(""),
  meta: jsonb("meta").$type<{ giftCard?: { recipientName: string; recipientMobile: string; message: string } }>().notNull().default({}),
});

export const orderEvents = pgTable("order_events", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  message: text("message").notNull(),
  adminId: integer("admin_id"),
  createdAt: created(),
});

/* ---------- مشتری‌سازی ---------- */
export const restockRequests = pgTable(
  "restock_requests",
  {
    id: serial("id").primaryKey(),
    variantId: integer("variant_id").notNull().references(() => variants.id, { onDelete: "cascade" }),
    mobile: text("mobile").notNull(),
    createdAt: created(),
    notifiedAt: timestamp("notified_at", { withTimezone: true }),
  },
  (t) => [uniqueIndex("restock_unique_idx").on(t.variantId, t.mobile)],
);

export const subscribers = pgTable("subscribers", {
  id: serial("id").primaryKey(),
  contact: text("contact").notNull().unique(),
  createdAt: created(),
});

/** گزارش هر پیامک ارسالی (برای عیب‌یابی در پنل). */
export const smsLog = pgTable("sms_log", {
  id: serial("id").primaryKey(),
  mobile: text("mobile").notNull(),
  template: text("template").notNull(),
  ok: boolean("ok").notNull(),
  detail: text("detail").notNull().default(""),
  createdAt: created(),
});

/* ---------- سبد رهاشده (برای پیامک یادآوری) ---------- */
export const carts = pgTable(
  "carts",
  {
    id: serial("id").primaryKey(),
    token: text("token").notNull().unique(), // در لینک بازگردانی سبد
    mobile: text("mobile").notNull(),
    name: text("name").notNull().default(""),
    customerId: integer("customer_id"),
    items: jsonb("items").$type<{ variantId: number; qty: number }[]>().notNull().default([]),
    total: money("total").notNull().default(0),
    remindedAt: timestamp("reminded_at", { withTimezone: true }),
    recoveredOrderId: integer("recovered_order_id"),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [uniqueIndex("carts_mobile_idx").on(t.mobile)],
);

/* ---------- نظر مشتری ---------- */
export const reviews = pgTable(
  "reviews",
  {
    id: serial("id").primaryKey(),
    productId: integer("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
    orderId: integer("order_id").references(() => orders.id, { onDelete: "set null" }),
    customerId: integer("customer_id"),
    name: text("name").notNull(),
    rating: integer("rating").notNull(), // ۱ تا ۵
    text: text("text").notNull().default(""),
    size: text("size").notNull().default(""), // سایزی که خریده
    fit: text("fit").notNull().default(""), // small | true | large
    images: jsonb("images").$type<number[]>().notNull().default([]),
    status: text("status").notNull().default("pending"), // pending | approved | rejected
    reply: text("reply").notNull().default(""), // پاسخ Aven
    createdAt: created(),
  },
  (t) => [index("reviews_product_idx").on(t.productId, t.status), uniqueIndex("reviews_order_product_idx").on(t.orderId, t.productId)],
);

/* ---------- لوک‌بوک ---------- */
export type LookImage = { mediaId: number; spots: { x: number; y: number; productId: number }[] };
export const looks = pgTable("looks", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  subtitle: text("subtitle").notNull().default(""),
  description: text("description").notNull().default(""),
  images: jsonb("images").$type<LookImage[]>().notNull().default([]),
  status: text("status").notNull().default("draft"), // draft | published
  sort: integer("sort").notNull().default(0),
  createdAt: created(),
});

/* ---------- کارت هدیه ---------- */
export const giftCards = pgTable("gift_cards", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(), // مثل AVEN-7KQ2-M9XD
  initialAmount: money("initial_amount").notNull(),
  balance: money("balance").notNull(),
  orderId: integer("order_id").references(() => orders.id, { onDelete: "set null" }), // سفارش خرید کارت (خالی = ساخت دستی در پنل)
  recipientName: text("recipient_name").notNull().default(""),
  recipientMobile: text("recipient_mobile").notNull().default(""),
  message: text("message").notNull().default(""),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: created(),
});
export const giftCardUses = pgTable("gift_card_uses", {
  id: serial("id").primaryKey(),
  giftCardId: integer("gift_card_id").notNull().references(() => giftCards.id, { onDelete: "cascade" }),
  orderId: integer("order_id").references(() => orders.id, { onDelete: "set null" }),
  amount: money("amount").notNull(), // منفی = برگشت به کارت (لغو سفارش)
  createdAt: created(),
});

/* ---------- مرجوعی و تعویض ---------- */
export type ReturnLine = { orderItemId: number; qty: number; reason: string; exchangeSize?: string };
export const returnRequests = pgTable(
  "return_requests",
  {
    id: serial("id").primaryKey(),
    orderId: integer("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
    type: text("type").notNull(), // return | exchange
    items: jsonb("items").$type<ReturnLine[]>().notNull().default([]),
    note: text("note").notNull().default(""), // توضیح مشتری
    status: text("status").notNull().default("requested"), // requested | approved | received | refunded | exchanged | rejected
    refundAmount: money("refund_amount").notNull().default(0),
    restocked: boolean("restocked").notNull().default(false),
    adminNote: text("admin_note").notNull().default(""),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [index("returns_order_idx").on(t.orderId)],
);

/* ---------- مشاورهٔ تصویری آنلاین ---------- */
export const appointments = pgTable(
  "appointments",
  {
    id: serial("id").primaryKey(),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    name: text("name").notNull(),
    mobile: text("mobile").notNull(),
    topic: text("topic").notNull().default(""),
    productId: integer("product_id"),
    status: text("status").notNull().default("booked"), // booked | done | cancelled
    remindedAt: timestamp("reminded_at", { withTimezone: true }),
    adminNote: text("admin_note").notNull().default(""),
    createdAt: created(),
  },
  (t) => [index("appointments_time_idx").on(t.startsAt)],
);

/* ---------- ژورنال (مقاله‌ها) ---------- */
export const posts = pgTable("posts", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  excerpt: text("excerpt").notNull().default(""),
  coverId: integer("cover_id"),
  content: text("content").notNull().default(""), // HTML
  status: text("status").notNull().default("draft"), // draft | published
  products: jsonb("products").$type<number[]>().notNull().default([]), // محصولات مرتبط زیر مقاله
  seoDescription: text("seo_description").notNull().default(""),
  publishedAt: timestamp("published_at", { withTimezone: true }),
  createdAt: created(),
  updatedAt: updated(),
});

/* ---------- تخفیف خودکار ---------- */
export const promotions = pgTable("promotions", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(), // نمایش به مشتری، مثل «دو قطعه، ۱۰٪ تخفیف»
  type: text("type").notNull(), // percent | gift
  percent: integer("percent").notNull().default(0),
  minQty: integer("min_qty").notNull().default(0), // حداقل تعداد اقلام (percent)
  minSubtotal: money("min_subtotal").notNull().default(0),
  categoryId: integer("category_id"), // خالی = همهٔ محصولات
  giftVariantId: integer("gift_variant_id"), // برای gift
  startsAt: timestamp("starts_at", { withTimezone: true }),
  endsAt: timestamp("ends_at", { withTimezone: true }),
  countdown: boolean("countdown").notNull().default(false), // نوار شمارش معکوس بالای سایت
  isActive: boolean("is_active").notNull().default(true),
  createdAt: created(),
});

/* ---------- جست‌وجوها (برای فهمیدن تقاضا) ---------- */
export const searchLog = pgTable("search_log", {
  q: text("q").primaryKey(), // متن نرمال‌شده
  count: integer("count").notNull().default(0),
  zero: integer("zero").notNull().default(0), // دفعاتی که نتیجه نداشت
  lastAt: timestamp("last_at", { withTimezone: true }).notNull().defaultNow(),
});

/* ---------- آمار بازدید (روزانه، بدون کوکی) ---------- */
export const analyticsDaily = pgTable(
  "analytics_daily",
  {
    day: text("day").notNull(), // YYYY-MM-DD به وقت تهران
    metric: text("metric").notNull(), // visitor | view | product | cart | checkout | paid | source
    key: text("key").notNull().default(""), // شناسهٔ محصول، منبع، …
    count: integer("count").notNull().default(0),
  },
  (t) => [uniqueIndex("analytics_daily_pk").on(t.day, t.metric, t.key)],
);
/* بازدیدکنندهٔ یکتای روز (هش روزانه از IP+مرورگر؛ هر روز پاک می‌شود) */
export const analyticsVisitors = pgTable("analytics_visitors", {
  hash: text("hash").primaryKey(),
  day: text("day").notNull(),
});

/* ---------- تاریخچهٔ کارهای مدیران ---------- */
export const adminLog = pgTable(
  "admin_log",
  {
    id: serial("id").primaryKey(),
    adminId: integer("admin_id"),
    action: text("action").notNull(),
    target: text("target").notNull().default(""),
    detail: text("detail").notNull().default(""),
    ip: text("ip").notNull().default(""),
    createdAt: created(),
  },
  (t) => [index("admin_log_created_idx").on(t.createdAt)],
);

/* ---------- گزارش ایمیل‌ها ---------- */
export const emailLog = pgTable("email_log", {
  id: serial("id").primaryKey(),
  to: text("to").notNull(),
  subject: text("subject").notNull(),
  ok: boolean("ok").notNull(),
  detail: text("detail").notNull().default(""),
  orderId: integer("order_id"),
  createdAt: created(),
});

/* ---------- درخواست فاکتور رسمی ---------- */
export const invoiceRequests = pgTable(
  "invoice_requests",
  {
    id: serial("id").primaryKey(),
    orderId: integer("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
    customerId: integer("customer_id"),
    billing: jsonb("billing").$type<Billing>().notNull(),
    status: text("status").notNull().default("requested"), // requested | issued | rejected
    adminNote: text("admin_note").notNull().default(""), // برای مشتری (مثلاً دلیل رد)
    issuedAt: timestamp("issued_at", { withTimezone: true }),
    createdAt: created(),
  },
  (t) => [uniqueIndex("invoice_requests_order_idx").on(t.orderId)],
);
