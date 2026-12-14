"use server";
import { logAdmin } from "@/lib/audit";
import sanitizeHtml from "sanitize-html";
import { adminFor } from "@/lib/admin";
import { invalidHoliday, returnDays } from "@/lib/business-days";
import { toLatinDigits } from "@/lib/format";
import { DEFAULTS, saveSetting, type SettingKey } from "@/lib/settings";

const AREA: Record<SettingKey, "content" | "settings" | "secure"> = {
  home: "content", menu: "content", announcement: "content",
  store: "settings", shop: "settings", invoice: "settings", loyalty: "settings", seo: "settings",
  payment: "secure", sms: "secure", alerts: "secure", email: "secure",
  marketing: "settings", giftCard: "settings", privateSale: "settings", returns: "settings",
  consult: "settings", trust: "content", referral: "settings", birthday: "settings",
};

/** مقدار ورودی را به شکل مقدار پیش‌فرض درمی‌آورد (کلید اضافه حذف، نوع‌ها اصلاح، طول متن محدود). */
function coerce(def: unknown, val: unknown): unknown {
  if (Array.isArray(def)) {
    if (!Array.isArray(val)) return def;
    const proto = def[0];
    return val.slice(0, 200).map((x) => (proto === undefined ? x : coerce(proto, x)));
  }
  if (def === null) return typeof val === "number" && val > 0 ? Math.floor(val) : null;
  if (typeof def === "object" && def) {
    const out: Record<string, unknown> = {};
    for (const [k, d] of Object.entries(def)) out[k] = coerce(d, (val as Record<string, unknown> | null)?.[k]);
    return out;
  }
  if (typeof def === "number") {
    const raw = typeof val === "string" ? toLatinDigits(val).replace(/[,،_\s]/g, "") : val;
    const num = Number(raw);
    return raw !== "" && Number.isFinite(num) ? num : def;
  }
  if (typeof def === "boolean") return !!val;
  if (typeof def === "string") return typeof val === "string" ? val.slice(0, 5000) : typeof val === "number" ? String(val) : def;
  return def;
}

export async function saveSettings(key: SettingKey, json: string) {
  try {
    const admin = await adminFor(AREA[key]);
    const input = JSON.parse(json);
    // عکس/فیلم صفحهٔ اول: پیش‌فرضشان null است؛ coerce عدد مثبت را نگه می‌دارد.
    const value = coerce(DEFAULTS[key], input) as Record<string, unknown>;
    if (key === "store") {
      const prev = (await import("@/lib/settings")).getSetting("store");
      if (admin.role !== "owner") value.trustHtml = (await prev).trustHtml;
      else
        value.trustHtml = sanitizeHtml(String(value.trustHtml || ""), {
          allowedTags: ["a", "img"],
          allowedAttributes: { a: ["href", "target", "referrerpolicy", "rel"], img: ["src", "alt", "referrerpolicy", "style", "code", "id"] },
          allowedSchemes: ["https"],
        });
    }
    if (key === "sms") {
      // ارقام فارسی/عربی (از کپی پنل ملی پیامک) و فاصله‌های اضافه
      for (const f of ["username", "apiKey", "otpTemplate", "orderTemplate", "restockTemplate", "priceDropTemplate", "adminTemplate", "cartTemplate", "reviewTemplate", "giftTemplate", "returnTemplate", "consultTemplate", "birthdayTemplate"]) {
        value[f] = toLatinDigits(String(value[f] ?? "")).replace(/[\s\u200c\u200f\u200e]+/g, "");
      }
      if (value.provider === "melipayamak" && value.username && /[^\x21-\x7e]/.test(String(value.username))) {
        return { ok: false, message: "نام کاربری ملی پیامک باید همان نام ورود به پنل باشد (حروف انگلیسی یا شمارهٔ موبایل)، نه نام و نام خانوادگی." };
      }
    }
    if (key === "email") {
      value.host = String(value.host).trim().toLowerCase();
      value.user = String(value.user).trim();
      value.pass = String(value.pass).replace(/\s+/g, ""); // رمز برنامهٔ Gmail با فاصله نمایش داده می‌شود
      if (!value.pass) value.pass = (await (await import("@/lib/settings")).getSetting("email")).pass;
      if (value.port === 465) value.secure = true;
    }
    if (key === "sms" && !value.apiKey) {
      // کلید در فرم نمایش داده نمی‌شود؛ خالی ماندن یعنی «بدون تغییر»
      value.apiKey = (await (await import("@/lib/settings")).getSetting("sms")).apiKey;
    }
    if (key === "payment") {
      // رمز و client_secret دیجی‌پی در فرم نمایش داده نمی‌شوند؛ خالی = بدون تغییر
      const prev = await (await import("@/lib/settings")).getSetting("payment");
      for (const f of ["digipayUsername", "digipayPassword", "digipayClientId", "digipayClientSecret", "zarinpalMerchant", "zibalMerchant"]) {
        value[f] = toLatinDigits(String(value[f] ?? "")).trim();
      }
      if (!value.digipayPassword) value.digipayPassword = prev.digipayPassword;
      if (!value.digipayClientSecret) value.digipayClientSecret = prev.digipayClientSecret;
      if (value.gateway === "digipay" && !(value.digipayUsername && value.digipayPassword && value.digipayClientId && value.digipayClientSecret)) {
        return { ok: false, message: "برای فعال کردن دیجی‌پی هر چهار مقدار username، password، client_id و client_secret لازم است." };
      }
    }
    if (key === "invoice" && !/^#[0-9a-fA-F]{6}$/.test(String(value.stampColor))) value.stampColor = "#7A6A48";
    if (key === "returns") value.days = returnDays(Number(value.days));
    if (key === "shop") {
      const badDate = invalidHoliday(String(value.holidays || ""));
      if (badDate) return { ok: false, message: `تاریخ تعطیل «${badDate}» معتبر نیست. نمونهٔ درست ۱۴۰۵/۰۱/۰۱ است.` };
      const v = value as { vatRate: number; sizes: string[]; priceRanges: (string | number)[] };
      v.priceRanges = (v.priceRanges ?? [])
        .map((x) => Number(toLatinDigits(String(x)).replace(/[^\d]/g, "")))
        .filter((x) => x > 0)
        .sort((a, b) => a - b)
        .slice(0, 6);
      v.vatRate = Math.min(30, Math.max(0, v.vatRate));
      v.sizes = v.sizes.map((s) => String(s).trim().toUpperCase()).filter(Boolean);
    }
    await saveSetting(key, value as never);
    await logAdmin(admin.id, "settings.save", key);
    return { ok: true, message: "ذخیره شد." };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "ذخیره نشد" };
  }
}
