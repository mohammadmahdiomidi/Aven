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
    telegram: "", // آیدی کانال یا حساب تلگرام (بدون @)
    hours: "هر روز، ۱۰ تا ۲۲",
    address: "",
    consultUrl: "",
    footerTagline: "Quiet luxury, timeless form.",
    trustHtml: "", // کد نماد اینماد/ساماندهی (فقط مالک)
    motion: "subtle" as "full" | "subtle" | "off", // انیمیشن‌ها: کامل (اسکرول نرم، کارت سه‌بعدی، ورود) | ملایم | خاموش
    comingSoon: true, // تا روز راه‌اندازی فقط مدیر سایت را می‌بیند
  },
  announcement: { enabled: true, text: "ارسال رایگان برای سفارش‌های بالای ۳۰ میلیون تومان، در جعبهٔ هدیهٔ Aven" },
  home: {
    heroKicker: "AVEN COLLECTION",
    heroTitle: "دوخته با عشق،\nپوشیده با اطمینان",
    heroTagline: "Sewn with love, worn with confidence.",
    heroText: "کالکشن زمستان ۱۴۰۵؛ لباس‌های مجلسی و روزمره از ساتن، کرپ و ابریشم، در تعداد محدود.",
    heroImageId: null as number | null,
    heroVideoId: null as number | null,
    heroArt: "arch", // arch | monogram | silk | form
    heroPrimary: { label: "دیدن کالکشن", href: "/shop?sort=new" },
    heroSecondary: { label: "لباس‌های مجلسی", href: "/c/party" },
    showCategories: true,
    newTitle: "جدیدترین‌ها",
    newCount: 4,
    newStyle: "grid" as "rail" | "grid", // جدیدترین‌ها: رگال آویزان یا شبکهٔ کارت
    giftTitle: "هر سفارش، یک هدیه",
    giftText:
      "لباس شما در کاغذ کادوی Aven پیچیده می‌شود، با برچسب پلمب بسته می‌شود و در جعبهٔ مشکی با روبان شامپاینی و کارت دست‌نویس به دستتان می‌رسد.",
    giftImageId: null as number | null,
    services: [
      { icon: "truck", title: "ارسال به سراسر ایران", text: "در جعبهٔ هدیهٔ Aven، با پیک، تیپاکس و پست" },
      { icon: "return", title: "تعویض تا ۷ روز کاری", text: "بازگشت یا تعویض سایز با برچسب سالم" },
      { icon: "ruler", title: "مشاورهٔ سایز آنلاین", text: "پیش از خرید، تماس تصویری کوتاه با استایلیست ما" },
      { icon: "card", title: "پرداخت امن", text: "پرداخت با همهٔ کارت‌های عضو شتاب" },
    ] as Service[],
    newsletterTitle: "اول از همه ببینید",
    newsletterText: "دعوت به رونمایی کالکشن‌ها و فروش خصوصی، فقط برای اعضای فهرست Aven.",
    newsletterGift: "", // مثل «هدیهٔ عضویت: ۵٪ تخفیف اولین خرید» (کد در تنظیمات › بازاریابی)
    showOccasions: true,
    occasionsTitle: "برای کدام لحظه؟",
    storyEnabled: true,
    storyKicker: "کالکشن زمستان ۱۴۰۵",
    storyTitle: "شب‌هایی که به یاد می‌مانند",
    storyText: "ساتن‌هایی که با نور شمع می‌درخشند و کرپ‌هایی که بی‌صدا حرکت می‌کنند؛ هر قطعه در تعداد محدود، برای لحظه‌هایی که می‌خواهید فراموش نشوند.",
    storyImageId: null as number | null,
    storyLink: { label: "دیدن لوک‌بوک", href: "/lookbook" },
    showReviews: true,
    reviewsTitle: "از زبان مشتری‌های Aven",
    instagramTitle: "Aven در اینستاگرام",
    instagramImages: [] as number[], // خالی = بخش نمایش داده نمی‌شود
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
      { label: "ژورنال", href: "/journal" },
    ] as MenuItem[],
    footerHelp: [
      { label: "چرا Aven", href: "/why-aven" },
      { label: "مشاورهٔ تصویری", href: "/consult" },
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
    showVat: false, // نمایش سهم مالیات بر ارزش افزوده به مشتری (پرداخت، سفارش، فاکتور عادی، ایمیل). فاکتور رسمی همیشه نشان می‌دهد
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
    occasions: ["مهمانی و عروسی", "شب‌نشینی", "شام رسمی", "روزمرهٔ شیک"], // «خرید بر اساس مناسبت»
    priceRanges: [5000000, 15000000, 25000000], // مرزهای فیلتر قیمت (تومان)
    quickSize: "XS:52,S:58,M:65,L:73,XL:200", // «سایز من چیه؟»: سقف وزن (کیلوگرم) هر سایز
    holidays: "", // تعطیلات رسمی شمسی، جداشده با ویرگول یا سطر جدید
    deliveryMin: 2, // تحویل تقریبی: از چند روز کاری بعد
    deliveryMax: 4, // تا چند روز کاری بعد (۰ = نمایش داده نشود)
    checkoutBadges: ["پرداخت امن", "تعویض رایگان سایز", "بسته‌بندی هدیهٔ Aven"],
    sizeNote: "اندازه‌ها به سانتی‌متر است. اگر بین دو سایز هستید، سایز بزرگ‌تر را انتخاب کنید.",
    shippingText:
      "ارسال رایگان برای سفارش‌های بالای ۳۰ میلیون تومان؛ پیک همان‌روز در تهران، تیپاکس و پست پیشتاز برای سایر شهرها.\nتا ۷ روز کاری پس از تحویل، امکان تعویض یا بازگشت با برچسب سالم.",
    giftEnabled: true,
    restockEnabled: true,
    guestCheckout: true,
  },
  invoice: {
    sellerName: "Aven Collection",
    nationalId: "",
    economicCode: "",
    address: "",
    postcode: "",
    phone: "",
    officialEnabled: true, // مشتری بتواند فاکتور رسمی درخواست کند
    stampEnabled: true, // مهر روی فاکتور سفارش‌های پرداخت‌شده
    stampColor: "#7A6A48", // رنگ جوهر (پیشنهاد: طلایی برند #7A6A48، سرمه‌ای کلاسیک #26345E، مشکی #1A1A1A)
    stampText: "aven-collection.com", // متن پایین دایره
    stampImageId: null as number | null, // عکس مهر رسمی (اختیاری؛ PNG با پس‌زمینهٔ شفاف)
  },
  loyalty: {
    enabled: true,
    tiers: [
      { key: "silver", name: "نقره‌ای", nameEn: "Silver member", min: 0, benefits: ["خبر رونمایی کالکشن‌ها", "بسته‌بندی هدیه برای همهٔ سفارش‌ها"] },
      { key: "gold", name: "طلایی", nameEn: "Gold member", min: 20000000, benefits: ["دسترسی ۴۸ ساعت زودتر به کالکشن‌های جدید", "ارسال رایگان همهٔ سفارش‌ها", "هدیهٔ تولد"] },
      { key: "diamond", name: "الماس", nameEn: "Diamond member", min: 50000000, benefits: ["دعوت به فروش خصوصی", "مشاورهٔ تصویری اختصاصی با استایلیست", "بسته‌بندی ویژهٔ هدیه"] },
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
    priceDropTemplate: "", // کاهش قیمت علاقه‌مندی ({0} = محصول، {1} = قیمت تازه)
    adminTemplate: "", // پیامک به مدیر: هشدار و گزارش روزانه ({0} = متن)
    cartTemplate: "", // یادآوری سبد ({0} = نام، {1} = کد لینک)
    reviewTemplate: "", // درخواست نظر ({0} = نام، {1} = کد لینک)
    giftTemplate: "", // کارت هدیه به گیرنده ({0} = نام فرستنده، {1} = مبلغ، {2} = کد)
    returnTemplate: "", // وضعیت مرجوعی ({0} = شمارهٔ سفارش، {1} = وضعیت)
    consultTemplate: "", // تأیید و یادآوری مشاوره ({0} = نام، {1} = زمان)
    birthdayTemplate: "", // تبریک تولد ({0} = نام، {1} = کد تخفیف)
  },
  alerts: {
    mobiles: "", // موبایل مدیران برای هشدار (با کاما)
    errorAlerts: true, // هشدار خطاهای پیاپی سایت
    downAlerts: true, // هشدار از دسترس خارج شدن (پس از برگشت)
    dailyReport: true, // گزارش فروش هر شب ساعت ۲۲
    overdueHours: 48, // هشدار سفارش پرداخت‌شده‌ای که ارسال نشده (۰ = خاموش)
  },
  consult: {
    enabled: true,
    title: "مشاورهٔ تصویری آنلاین",
    text: "پیش از خرید، در یک تماس تصویری کوتاه با استایلیست Aven دربارهٔ سایز، جنس پارچه و ست کردن لباس صحبت کنید. رایگان است.",
    method: "تماس تصویری واتس‌اپ", // روش تماس (به مشتری نمایش داده می‌شود)
    days: [6, 0, 1, 2, 3], // روزهای هفته (۶ = شنبه، ۰ = یکشنبه، … ۵ = جمعه)
    start: "11:00",
    end: "19:00",
    duration: 20, // دقیقه
    daysAhead: 7,
    minNoticeHours: 3,
  },
  trust: {
    title: "چرا Aven",
    intro: "خرید آنلاین لباس لوکس یعنی اعتماد. این‌ها قول‌های ما به شماست.",
    items: [
      { icon: "return", title: "بازگشت و تعویض آسان", text: "تا ۷ روز کاری پس از تحویل، با برچسب سالم. تعویض سایز رایگان." },
      { icon: "ruler", title: "اندازهٔ دقیق هر لباس", text: "اندازهٔ واقعی هر سایز و قد و سایز مدل در صفحهٔ هر محصول؛ و مشاورهٔ تصویری رایگان." },
      { icon: "card", title: "پرداخت امن", text: "از درگاه رسمی بانکی؛ اطلاعات کارت شما هرگز به ما نمی‌رسد." },
      { icon: "gift", title: "بسته‌بندی هدیه", text: "هر سفارش در جعبهٔ Aven، با کارت دست‌نویس." },
      { icon: "truck", title: "ارسال پیگیری‌پذیر", text: "کد رهگیری با پیامک؛ ارسال به سراسر ایران." },
      { icon: "heart", title: "نظر خریداران واقعی", text: "فقط کسانی که خرید کرده‌اند می‌توانند نظر بدهند." },
    ] as Service[],
  },
  referral: {
    enabled: true,
    friendPercent: 10, // تخفیف خرید اول دوستِ دعوت‌شده
    friendMax: 2000000, // سقف تخفیف دوست (تومان)
    reward: 500000, // کارت هدیهٔ دعوت‌کننده پس از پرداخت خرید دوست (تومان)
  },
  birthday: {
    enabled: true,
    percent: 15,
    maxDiscount: 3000000,
    validDays: 30,
    daysBefore: 7,
  },
  marketing: {
    cartReminder: true,
    cartDelayHours: 3,
    newsletterCoupon: "", // کد تخفیفی که پس از عضویت در خبرنامه نمایش داده می‌شود (از بخش تخفیف‌ها بسازید)
    priceDropSms: true, // پیامک کاهش قیمت برای علاقه‌مندی‌ها
    reviewPhotoCoupon: "", // کد هدیه پس از ثبت نظر با عکس
    failedPaymentSms: true, // پیامک لینک سبد ۳۰ دقیقه پس از پرداخت ناموفق (الگوی یادآوری سبد)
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
    freeExchange: true, // «تعویض سایز رایگان» (هزینهٔ ارسال دوباره با Aven)
    freeExchangeText: "تعویض سایز رایگان: اگر اندازه نبود، سایز دیگر را بدون هزینهٔ ارسال برایتان می‌فرستیم.",
    reasons: ["سایز مناسب نبود", "با عکس فرق داشت", "کیفیت مطابق انتظار نبود", "منصرف شدم", "سایر"],
  },
  email: {
    enabled: false,
    host: "", // مثل smtp.gmail.com یا mail.آدرس‌هاست
    port: 587,
    secure: false, // true فقط برای پورت ۴۶۵
    user: "",
    pass: "", // هرگز به مرورگر فرستاده نمی‌شود
    fromName: "Aven Collection",
    fromEmail: "info@aven-collection.com",
    bcc: "", // رونوشت مخفی هر رسید برای خودتان (اختیاری)
    sendReceipt: true, // رسید و فاکتور پس از پرداخت موفق
  },
  payment: {
    gateway: "none" as "none" | "zarinpal" | "zibal" | "digipay" | "test",
    zarinpalMerchant: "",
    zibalMerchant: "",
    digipayUsername: "",
    digipayPassword: "",
    digipayClientId: "",
    digipayClientSecret: "",
    sandbox: false,
  },
  seo: {
    title: "Aven Collection",
    description: "فروشگاه لباس لوکس Aven — لباس‌های مجلسی و روزمره از ساتن، کرپ و ابریشم.",
  },
};

export type Settings = typeof DEFAULTS;
export type SettingKey = keyof Settings;

// یک حافظهٔ موقت مشترک برای کل پروسه: Next ممکن است این ماژول را در چند بستهٔ جدا (اکشن‌ها، API ها) بارگذاری کند؛
// با globalThis، ذخیرهٔ تنظیمات در پنل همه را فوراً به‌روز می‌کند.
const g = globalThis as unknown as { __avenSettings?: Map<string, { at: number; value: unknown }> };
const cache = (g.__avenSettings ??= new Map());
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
