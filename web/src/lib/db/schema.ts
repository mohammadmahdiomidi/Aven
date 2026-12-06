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
    createdAt: created(),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
  },
  (t) => [index("customers_created_idx").on(t.createdAt)],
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
    sort: integer("sort").notNull().default(0),
    seoTitle: text("seo_title").notNull().default(""),
    seoDescription: text("seo_description").notNull().default(""),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [index("products_status_idx").on(t.status, t.sort), index("products_category_idx").on(t.categoryId)],
);

/** هر ترکیب سایز × رنگ یک ردیف با موجودی خودش. محصول بدون سایز/رنگ یک ردیف با size و color خالی دارد. */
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
  provinces: text("provinces").notNull().default("all"),
  freeEligible: boolean("free_eligible").notNull().default(true), // مشمول ارسال رایگان بالای آستانه؟
  sort: integer("sort").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
});

export const orders = pgTable(
  "orders",
  {
    id: serial("id").primaryKey(),
    number: text("number").notNull().unique(), // مثل AVN-10023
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
