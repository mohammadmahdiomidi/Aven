/** فیلدهای هر بخش تنظیمات در پنل. افزودن تنظیم جدید: اول DEFAULTS در src/lib/settings.ts، بعد اینجا. */
import type { Field } from "@/components/admin/SettingsForm";

export const SECTIONS: Record<string, { title: string; key: "store" | "shop" | "payment" | "sms" | "invoice" | "loyalty" | "seo" | "alerts" | "marketing" | "giftCard" | "privateSale" | "returns"; intro?: string; fields: Field[] }> = {
  store: {
    title: "فروشگاه",
    key: "store",
    fields: [
      { k: "comingSoon", label: "حالت «به‌زودی»", type: "bool", hint: "تا روز راه‌اندازی روشن بماند؛ فقط مدیران سایت را می‌بینند" },
      { k: "phone", label: "تلفن پشتیبانی", type: "text", ltr: true },
      { k: "email", label: "ایمیل", type: "text", ltr: true },
      { k: "instagram", label: "آیدی اینستاگرام (بدون @)", type: "text", ltr: true },
      { k: "hours", label: "ساعت پاسخ‌گویی", type: "text" },
      { k: "address", label: "نشانی", type: "textarea" },
      { k: "consultUrl", label: "لینک دکمهٔ مشاوره (واتس‌اپ، تلگرام یا بله)", type: "text", ltr: true, hint: "خالی = بدون دکمه. مثل https://wa.me/98912xxxxxxx" },
      { k: "footerTagline", label: "شعار پابرگ", type: "text" },
      { k: "trustHtml", label: "کد نماد اینماد / ساماندهی", type: "code", hint: "فقط مالک. کدی که سایت اینماد می‌دهد را اینجا بچسبانید." },
    ],
  },
  shop: {
    title: "خرید و سایز",
    key: "shop",
    fields: [
      { k: "freeShippingOver", label: "ارسال رایگان برای خرید بالای (تومان؛ ۰ = خاموش)", type: "number" },
      { k: "vatRate", label: "نرخ مالیات بر ارزش افزوده (درصد، داخل قیمت‌ها)", type: "number" },
      { k: "lowStock", label: "نمایش «فقط X عدد باقی مانده» وقتی موجودی کمتر یا مساوی", type: "number" },
      { k: "newDays", label: "محصولات چند روز اخیر «جدید» نمایش داده شوند", type: "number" },
      { k: "guestCheckout", label: "خرید بدون ورود (مهمان)", type: "bool" },
      { k: "giftEnabled", label: "گزینهٔ «ارسال به‌عنوان هدیه» در خرید", type: "bool" },
      { k: "restockEnabled", label: "«موجود شد، خبرم کن» (نیاز به الگوی پیامک)", type: "bool" },
      { k: "shippingText", label: "متن «ارسال و بازگشت» در صفحهٔ محصول", type: "textarea" },
      { k: "sizes", label: "سایزها به ترتیب (با کاما)", type: "csv" },
      { k: "sizeTable", label: "جدول سایز", type: "sizeTable" },
      { k: "sizeNote", label: "توضیح زیر جدول سایز", type: "text" },
    ],
  },
  payment: {
    title: "پرداخت",
    key: "payment",
    intro: "پس از گرفتن اینماد و قرارداد با درگاه، شناسهٔ پذیرنده (مرچنت) را اینجا وارد کنید. «آزمایشی» فقط برای تست کامل خرید است و پولی جابه‌جا نمی‌کند.",
    fields: [
      { k: "gateway", label: "درگاه فعال", type: "select", options: [["none", "خاموش"], ["zarinpal", "زرین‌پال"], ["zibal", "زیبال"], ["test", "آزمایشی (فقط تست)"]] },
      { k: "zarinpalMerchant", label: "مرچنت زرین‌پال", type: "text", ltr: true },
      { k: "zibalMerchant", label: "مرچنت زیبال («zibal» برای حالت آزمایشی زیبال)", type: "text", ltr: true },
      { k: "sandbox", label: "حالت sandbox زرین‌پال", type: "bool" },
    ],
  },
  sms: {
    title: "پیامک",
    key: "sms",
    intro: "الگوها باید در پنل سرویس پیامک ثبت و تأیید شده باشند. ملی پیامک: متغیرها {0}، {1}. IP سرور را در پنل ملی پیامک «مجاز» کنید.",
    fields: [
      { k: "enabled", label: "پیامک فعال", type: "bool" },
      { k: "provider", label: "سرویس", type: "select", options: [["melipayamak", "ملی پیامک"], ["kavenegar", "کاوه‌نگار"], ["smsir", "SMS.ir"], ["log", "آزمایشی (فقط گزارش سرور)"]] },
      { k: "username", label: "نام کاربری پنل (ملی پیامک)", type: "text", ltr: true },
      { k: "apiKey", label: "کلید API", type: "password", hint: "ملی پیامک: پنل > تنظیمات > توسعه‌دهندگان > APIKey" },
      { k: "otpTemplate", label: "الگوی کد ورود ({0} = کد)", type: "text", ltr: true },
      { k: "orderTemplate", label: "الگوی وضعیت سفارش ({0} = شماره، {1} = وضعیت)", type: "text", ltr: true },
      { k: "restockTemplate", label: "الگوی «موجود شد» ({0} = محصول، {1} = سایز/رنگ)", type: "text", ltr: true },
      { k: "adminTemplate", label: "الگوی پیام به مدیر: هشدار و گزارش روزانه ({0} = متن)", type: "text", ltr: true, hint: "متن پیشنهادی الگو: «Aven: {0}»" },
      { k: "cartTemplate", label: "الگوی یادآوری سبد ({0} = نام، {1} = کد)", type: "text", ltr: true, hint: "پیشنهاد: «{0} عزیز، سبد خریدتان در Aven منتظر شماست: aven-collection.com/r/{1}»" },
      { k: "reviewTemplate", label: "الگوی درخواست نظر ({0} = نام، {1} = کد)", type: "text", ltr: true, hint: "پیشنهاد: «{0} عزیز، نظرتان دربارهٔ خریدتان از Aven برایمان ارزشمند است: aven-collection.com/review/{1}»" },
      { k: "giftTemplate", label: "الگوی کارت هدیه ({0} = فرستنده، {1} = مبلغ، {2} = کد)", type: "text", ltr: true, hint: "پیشنهاد: «{0} برای شما کارت هدیهٔ Aven به مبلغ {1} تومان فرستاده است. کد: {2} — aven-collection.com»" },
      { k: "returnTemplate", label: "الگوی وضعیت مرجوعی ({0} = شمارهٔ سفارش، {1} = وضعیت)", type: "text", ltr: true },
    ],
  },
  alerts: {
    title: "هشدار و گزارش",
    key: "alerts",
    intro: "پیامک به مدیران با الگوی «پیام به مدیر» (تنظیمات › پیامک). سرور هر ۵ دقیقه سلامت سایت را بررسی می‌کند.",
    fields: [
      { k: "mobiles", label: "موبایل مدیران (با کاما جدا کنید)", type: "text", ltr: true },
      { k: "dailyReport", label: "گزارش فروش هر شب ساعت ۲۲ (سفارش‌ها، فروش، موجودی رو به اتمام)", type: "bool" },
      { k: "errorAlerts", label: "هشدار خطاهای پیاپی سایت (حداکثر یک پیام در ساعت)", type: "bool" },
      { k: "downAlerts", label: "هشدار از دسترس خارج شدن سایت (پس از برگشت، با مدت قطعی)", type: "bool" },
    ],
  },
  marketing: {
    title: "یادآوری و نظرها",
    key: "marketing",
    fields: [
      { k: "cartReminder", label: "پیامک یادآوری سبد رهاشده (یک بار برای هر سبد)", type: "bool" },
      { k: "cartDelayHours", label: "چند ساعت پس از رها شدن سبد", type: "number" },
      { k: "reviewRequest", label: "پیامک درخواست نظر پس از تحویل", type: "bool" },
      { k: "reviewDelayDays", label: "چند روز پس از «تحویل شد»", type: "number" },
      { k: "reviewsEnabled", label: "نمایش نظرهای تأییدشده در صفحهٔ محصول", type: "bool" },
    ],
  },
  giftCard: {
    title: "کارت هدیه",
    key: "giftCard",
    intro: "صفحهٔ خرید: /gift-card — کدها در «بازاریابی › کارت‌های هدیه» دیده می‌شوند.",
    fields: [
      { k: "enabled", label: "فروش کارت هدیه فعال", type: "bool" },
      { k: "title", label: "عنوان صفحه", type: "text" },
      { k: "text", label: "متن صفحه", type: "textarea" },
      { k: "imageId", label: "عکس کارت", type: "media", accept: "image/*" },
      { k: "amounts", label: "مبلغ‌های پیشنهادی (تومان، با کاما)", type: "csv" },
      { k: "minCustom", label: "حداقل مبلغ دلخواه (۰ = بدون مبلغ دلخواه)", type: "number" },
      { k: "maxCustom", label: "حداکثر مبلغ دلخواه", type: "number" },
      { k: "validMonths", label: "اعتبار (ماه)", type: "number" },
    ],
  },
  privateSale: {
    title: "فروش خصوصی",
    key: "privateSale",
    intro: "در صفحهٔ هر محصول می‌توانید «فقط برای اعضای ویژه تا تاریخ …» را بزنید. اعضای سطح لازم باشگاه، یا هر کس لینک دسترسی را باز کند، آن را می‌بینند.",
    fields: [
      { k: "accessCode", label: "کد لینک دسترسی (لینک: aven-collection.com/vip/کد)", type: "text", ltr: true, hint: "حروف و عدد انگلیسی؛ خالی = لینک خاموش" },
      { k: "label", label: "برچسب روی محصول", type: "text" },
      { k: "text", label: "متن برای دیگران", type: "textarea" },
    ],
  },
  returns: {
    title: "مرجوعی و تعویض",
    key: "returns",
    fields: [
      { k: "enabled", label: "درخواست مرجوعی/تعویض از حساب مشتری", type: "bool" },
      { k: "days", label: "مهلت (روز پس از تحویل)", type: "number" },
      { k: "reasons", label: "دلیل‌ها (با کاما)", type: "csv" },
    ],
  },
  invoice: {
    title: "فاکتور",
    key: "invoice",
    fields: [
      { k: "sellerName", label: "نام فروشنده", type: "text" },
      { k: "nationalId", label: "شناسهٔ ملی / کد ملی", type: "text", ltr: true },
      { k: "economicCode", label: "کد اقتصادی", type: "text", ltr: true },
      { k: "address", label: "نشانی", type: "textarea" },
      { k: "postcode", label: "کد پستی", type: "text", ltr: true },
      { k: "phone", label: "تلفن", type: "text", ltr: true },
    ],
  },
  loyalty: {
    title: "باشگاه مشتریان",
    key: "loyalty",
    fields: [
      { k: "enabled", label: "باشگاه فعال", type: "bool" },
      { k: "tiers", label: "سطح‌ها", type: "tiers" },
    ],
  },
  seo: {
    title: "سئو",
    key: "seo",
    fields: [
      { k: "title", label: "عنوان سایت", type: "text" },
      { k: "description", label: "توضیح سایت (برای گوگل و پیش‌نمایش لینک)", type: "textarea" },
    ],
  },
};

export const HOME_FIELDS: Field[] = [
  { k: "heroTitle", label: "تیتر بالای صفحه (هر خط یک سطر)", type: "textarea" },
  { k: "heroTagline", label: "شعار انگلیسی زیر تیتر", type: "text", ltr: true },
  { k: "heroText", label: "متن", type: "textarea" },
  { k: "heroImageId", label: "عکس بزرگ بالای صفحه (جای طرح خطی)", type: "media", accept: "image/*" },
  { k: "heroVideoId", label: "فیلم بالای صفحه (بی‌صدا، تکرارشونده)", type: "media", accept: "video/mp4,video/webm" },
  { k: "heroPrimary.label", label: "دکمهٔ اول: متن", type: "text" },
  { k: "heroPrimary.href", label: "دکمهٔ اول: لینک", type: "text", ltr: true },
  { k: "heroSecondary.label", label: "دکمهٔ دوم: متن", type: "text" },
  { k: "heroSecondary.href", label: "دکمهٔ دوم: لینک", type: "text", ltr: true },
  { k: "", label: "بخش‌ها", type: "heading" },
  { k: "showCategories", label: "نمایش دایره‌های دسته‌ها", type: "bool" },
  { k: "newTitle", label: "عنوان بخش محصولات جدید", type: "text" },
  { k: "newCount", label: "تعداد محصولات جدید", type: "number" },
  { k: "giftTitle", label: "بخش هدیه: عنوان", type: "text" },
  { k: "giftText", label: "بخش هدیه: متن", type: "textarea" },
  { k: "giftImageId", label: "بخش هدیه: عکس (جای طرح جعبه)", type: "media", accept: "image/*" },
  { k: "services", label: "نوار خدمات", type: "services" },
  { k: "newsletterTitle", label: "خبرنامه: عنوان", type: "text" },
  { k: "newsletterText", label: "خبرنامه: متن", type: "textarea" },
];

export const ANNOUNCEMENT_FIELDS: Field[] = [
  { k: "enabled", label: "نوار اعلان بالای سایت", type: "bool" },
  { k: "text", label: "متن اعلان", type: "text" },
];

export const MENU_FIELDS: Field[] = [
  { k: "header", label: "منوی بالای سایت", type: "links", hint: "لینک‌ها: /c/نامک‌دسته، /shop?sort=new، /pages/نامک‌برگه یا نشانی کامل" },
  { k: "footerShop", label: "پابرگ: فروشگاه", type: "links" },
  { k: "footerHelp", label: "پابرگ: راهنما", type: "links" },
];
