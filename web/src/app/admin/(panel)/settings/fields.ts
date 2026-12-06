/** فیلدهای هر بخش تنظیمات در پنل. افزودن تنظیم جدید: اول DEFAULTS در src/lib/settings.ts، بعد اینجا. */
import type { Field } from "@/components/admin/SettingsForm";

export const SECTIONS: Record<string, { title: string; key: "store" | "shop" | "payment" | "sms" | "invoice" | "loyalty" | "seo"; intro?: string; fields: Field[] }> = {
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
