/**
 * تنظیمات قابل ویرایش از پنل مدیریت (جدول settings، کلید → JSON).
 * هر کلید یک مقدار پیش‌فرض کامل دارد؛ هر چیزی که در پنل ذخیره نشده، از اینجا خوانده می‌شود.
 * افزودن تنظیم جدید: یک فیلد به DEFAULTS اضافه کنید و در فرم مربوط در پنل (src/app/admin/settings) نمایش دهید.
 */
import "server-only";
import { eq } from "drizzle-orm";
import { getDb, schema } from "./db";

export type MenuItem = { label: string; href: string };
export type SizeRow = { size: string; b: [number, number]; w: [number, number]; hp: [number, number] };
export type Tier = { key: string; name: string; nameEn: string; min: number; benefits: string[] };
export type Service = { icon: "truck" | "return" | "ruler" | "card" | "gift" | "heart"; title: string; text: string };

export const DEFAULTS = {
  store: {
    name: "Aven Collection",
    phone: "",
    email: "",
    instagram: "aven.collection",
    hours: "هر روز، ۱۰ تا ۲۲",
    address: "",
    consultUrl: "",
    footerTagline: "Quiet luxury, timeless form.",
    trustHtml: "", // کد نماد اینماد/ساماندهی (فقط مالک)
    comingSoon: true, // تا روز راه‌اندازی فقط مدیر سایت را می‌بیند
  },
  announcement: { enabled: true, text: "ارسال رایگان برای سفارش‌های بالای ۳۰ میلیون تومان، در جعبهٔ هدیهٔ Aven" },
  home: {
    heroTitle: "دوخته با عشق،\nپوشیده با اطمینان",
    heroTagline: "Sewn with love, worn with confidence.",
    heroText: "کالکشن زمستان ۱۴۰۵؛ لباس‌های مجلسی و روزمره از ساتن، کرپ و ابریشم، در تعداد محدود.",
    heroImageId: null as number | null,
    heroVideoId: null as number | null,
    heroPrimary: { label: "دیدن کالکشن", href: "/shop?sort=new" },
    heroSecondary: { label: "لباس‌های مجلسی", href: "/c/party" },
    showCategories: true,
    newTitle: "جدیدترین‌ها",
    newCount: 4,
    giftTitle: "هر سفارش، یک هدیه",
    giftText:
      "لباس شما در کاغذ کادوی Aven پیچیده می‌شود، با برچسب پلمب بسته می‌شود و در جعبهٔ مشکی با روبان شامپاینی و کارت دست‌نویس به دستتان می‌رسد.",
    giftImageId: null as number | null,
    services: [
      { icon: "truck", title: "ارسال به سراسر ایران", text: "پیک همان‌روز در تهران، تیپاکس و پست پیشتاز" },
      { icon: "return", title: "تعویض ۷ روزه", text: "بازگشت یا تعویض سایز با برچسب سالم" },
      { icon: "ruler", title: "مشاورهٔ سایز", text: "قبل از خرید با استایلیست ما صحبت کنید" },
      { icon: "card", title: "پرداخت امن", text: "پرداخت با همهٔ کارت‌های عضو شتاب" },
    ] as Service[],
    newsletterTitle: "اول از همه ببینید",
    newsletterText: "دعوت به رونمایی کالکشن‌ها و فروش خصوصی، فقط برای اعضای فهرست Aven.",
  },
  menu: {
    header: [
      { label: "جدیدترین‌ها", href: "/shop?sort=new" },
      { label: "مجلسی", href: "/c/party" },
      { label: "روزمره", href: "/c/daily" },
      { label: "اکسسوری", href: "/c/acc" },
    ] as MenuItem[],
    footerShop: [
      { label: "جدیدترین‌ها", href: "/shop?sort=new" },
      { label: "مجلسی", href: "/c/party" },
      { label: "روزمره", href: "/c/daily" },
      { label: "اکسسوری", href: "/c/acc" },
      { label: "لوک‌بوک", href: "/lookbook" },
      { label: "کارت هدیه", href: "/gift-card" },
    ] as MenuItem[],
    footerHelp: [
      { label: "راهنمای سایز", href: "/pages/size-guide" },
      { label: "ارسال و تحویل", href: "/pages/shipping" },
      { label: "تعویض و بازگشت", href: "/pages/returns" },
      { label: "تماس با ما", href: "/pages/contact" },
      { label: "پیگیری سفارش", href: "/account/orders" },
    ] as MenuItem[],
  },
  shop: {
    freeShippingOver: 30000000,
    vatRate: 10, // درصد؛ قیمت‌ها شامل مالیات‌اند
    lowStock: 3,
    newDays: 45,
    sizes: ["XS", "S", "M", "L", "XL"],
    sizeTable: [
      { size: "XS", b: [80, 84], w: [62, 66], hp: [86, 90] },
      { size: "S", b: [84, 88], w: [66, 70], hp: [90, 94] },
      { size: "M", b: [88, 92], w: [70, 74], hp: [94, 98] },
      { size: "L", b: [92, 98], w: [74, 80], hp: [98, 104] },
      { size: "XL", b: [98, 104], w: [80, 86], hp: [104, 110] },
    ] as SizeRow[],
    sizeNote: "اندازه‌ها به سانتی‌متر است. اگر بین دو سایز هستید، سایز بزرگ‌تر را انتخاب کنید.",
    shippingText:
      "ارسال رایگان برای سفارش‌های بالای ۳۰ میلیون تومان؛ پیک همان‌روز در تهران، تیپاکس و پست پیشتاز برای سایر شهرها.\nتا ۷ روز پس از تحویل، امکان تعویض یا بازگشت با برچسب سالم.\nاصلاح قد و تنگ کردن رایگان در آتلیه.",
    giftEnabled: true,
    restockEnabled: true,
    guestCheckout: true,
  },
  invoice: { sellerName: "Aven Collection", nationalId: "", economicCode: "", address: "", postcode: "", phone: "" },
  loyalty: {
    enabled: true,
    tiers: [
      { key: "silver", name: "نقره‌ای", nameEn: "Silver member", min: 0, benefits: ["خبر رونمایی کالکشن‌ها", "بسته‌بندی هدیه برای همهٔ سفارش‌ها"] },
      { key: "gold", name: "طلایی", nameEn: "Gold member", min: 20000000, benefits: ["دسترسی ۴۸ ساعت زودتر به کالکشن‌های جدید", "اصلاح رایگان نامحدود در آتلیه", "هدیهٔ تولد"] },
      { key: "diamond", name: "الماس", nameEn: "Diamond member", min: 50000000, benefits: ["دعوت به فروش خصوصی", "استایلیست اختصاصی", "ارسال رایگان همهٔ سفارش‌ها"] },
    ] as Tier[],
  },
  sms: {
    enabled: false,
    provider: "melipayamak" as "melipayamak" | "kavenegar" | "smsir" | "log",
    username: "",
    apiKey: "",
    otpTemplate: "",
    orderTemplate: "",
    restockTemplate: "",
    adminTemplate: "", // پیامک به مدیر: هشدار و گزارش روزانه ({0} = متن)
    cartTemplate: "", // یادآوری سبد ({0} = نام، {1} = کد لینک)
    reviewTemplate: "", // درخواست نظر ({0} = نام، {1} = کد لینک)
    giftTemplate: "", // کارت هدیه به گیرنده ({0} = نام فرستنده، {1} = مبلغ، {2} = کد)
    returnTemplate: "", // وضعیت مرجوعی ({0} = شمارهٔ سفارش، {1} = وضعیت)
  },
  alerts: {
    mobiles: "", // موبایل مدیران برای هشدار (با کاما)
    errorAlerts: true, // هشدار خطاهای پیاپی سایت
    downAlerts: true, // هشدار از دسترس خارج شدن (پس از برگشت)
    dailyReport: true, // گزارش فروش هر شب ساعت ۲۲
  },
  marketing: {
    cartReminder: true,
    cartDelayHours: 3,
    reviewRequest: true,
    reviewDelayDays: 3, // چند روز پس از «تحویل شد»
    reviewsEnabled: true, // نمایش نظرها در صفحهٔ محصول
  },
  giftCard: {
    enabled: true,
    amounts: [3000000, 5000000, 10000000, 20000000],
    minCustom: 1000000, // ۰ = مبلغ دلخواه خاموش
    maxCustom: 100000000,
    validMonths: 12,
    imageId: null as number | null,
    title: "کارت هدیه Aven",
    text: "هدیه‌ای که همیشه اندازه است. کد کارت با پیامک برای گیرنده فرستاده می‌شود و در هر خریدی، تا سقف مبلغ کارت، قابل استفاده است.",
  },
  privateSale: {
    accessCode: "", // لینک دسترسی: /vip/کد ؛ خالی = فقط بر اساس سطح باشگاه
    label: "فروش خصوصی",
    text: "این محصول فعلاً فقط برای اعضای ویژهٔ Aven در دسترس است.",
  },
  returns: {
    enabled: true,
    days: 7, // مهلت درخواست پس از تحویل
    reasons: ["سایز مناسب نبود", "با عکس فرق داشت", "کیفیت مطابق انتظار نبود", "منصرف شدم", "سایر"],
  },
  payment: {
    gateway: "none" as "none" | "zarinpal" | "zibal" | "test",
    zarinpalMerchant: "",
    zibalMerchant: "",
    sandbox: false,
  },
  seo: {
    title: "Aven Collection",
    description: "فروشگاه لباس لوکس Aven — لباس‌های مجلسی و روزمره از ساتن، کرپ و ابریشم.",
  },
};

export type Settings = typeof DEFAULTS;
export type SettingKey = keyof Settings;

const cache = new Map<string, { at: number; value: unknown }>();
const TTL = 15_000;

function merge<T>(def: T, val: unknown): T {
  if (Array.isArray(def)) return (Array.isArray(val) ? val : def) as T;
  if (def && typeof def === "object") {
    const out: Record<string, unknown> = { ...(def as Record<string, unknown>) };
    if (val && typeof val === "object" && !Array.isArray(val)) {
      for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
        out[k] = k in out ? merge(out[k], v) : v;
      }
    }
    return out as T;
  }
  return (val === undefined ? def : val) as T;
}

export async function getSetting<K extends SettingKey>(key: K): Promise<Settings[K]> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.value as Settings[K];
  const db = await getDb();
  const row = await db.query.settings.findFirst({ where: eq(schema.settings.key, key) });
  const value = merge(DEFAULTS[key], row?.value);
  cache.set(key, { at: Date.now(), value });
  return value;
}

export async function saveSetting<K extends SettingKey>(key: K, value: Settings[K]) {
  const db = await getDb();
  await db
    .insert(schema.settings)
    .values({ key, value: value as unknown as object, updatedAt: new Date() })
    .onConflictDoUpdate({ target: schema.settings.key, set: { value: value as unknown as object, updatedAt: new Date() } });
  cache.delete(key);
}
