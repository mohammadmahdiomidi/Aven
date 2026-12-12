/**
 * زیرساخت دوزبانه (فارسی / انگلیسی) برای فاز نسخهٔ انگلیسی Aven Collection.
 * فعلاً زبان پیش‌فرض سایت «fa» است؛ با افزودن کوکی aven_lang=en یا مسیر /en قابل فعال‌سازی است.
 */
export type Locale = "fa" | "en";

export const LOCALE_COOKIE = "aven_lang";

export const DICT = {
  fa: {
    shop: "فروشگاه",
    newArrivals: "جدیدترین‌ها",
    account: "حساب کاربری",
    cart: "سبد خرید",
    addToCart: "افزودن به سبد خرید",
    checkout: "تکمیل خرید",
    outOfStock: "ناموجود",
    inStock: "موجود، ارسال از فردا",
    sizeGuide: "راهنمای سایز",
    freeShipping: "ارسال رایگان",
    search: "جست‌وجو در محصولات",
    completeLook: "تکمیل استایل",
  },
  en: {
    shop: "Shop",
    newArrivals: "New Arrivals",
    account: "Account",
    cart: "Shopping Bag",
    addToCart: "Add to Bag",
    checkout: "Checkout",
    outOfStock: "Sold Out",
    inStock: "In Stock — Ships Tomorrow",
    sizeGuide: "Size Guide",
    freeShipping: "Complimentary Shipping",
    search: "Search collection",
    completeLook: "Complete the Look",
  },
} as const;

export type DictKey = keyof typeof DICT.fa;

export function dir(locale: Locale): "rtl" | "ltr" {
  return locale === "en" ? "ltr" : "rtl";
}

export function t(locale: Locale, key: DictKey): string {
  return DICT[locale][key];
}
