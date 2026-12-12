import { describe, expect, it } from "vitest";
import { jdate, normalizeMobile, parseJalali, parseNonNegInt, slugify, toJalaliInput, toLatinDigits } from "../src/lib/format";

describe("تاریخ شمسی", () => {
  it("تبدیل رفت و برگشت برای ۲۰ سال با Intl یکی است", () => {
    for (let t = Date.UTC(2016, 0, 1); t < Date.UTC(2036, 0, 1); t += 86400000) {
      const d = new Date(t);
      const s = toJalaliInput(d, false);
      expect(s).toBe(toLatinDigits(jdate(d)));
      expect(toJalaliInput(parseJalali(s), false)).toBe(s);
    }
  });
  it("ساعت تهران و پایان روز", () => {
    expect(parseJalali("۱۴۰۵/۰۹/۱۵")?.toISOString()).toBe("2026-12-05T20:30:00.000Z");
    expect(parseJalali("1405/09/15", true)?.toISOString()).toBe("2026-12-06T20:29:00.000Z");
    expect(parseJalali("1405/13/01")).toBeNull();
    expect(parseJalali("abc")).toBeNull();
  });
});

describe("ورودی‌ها", () => {
  it("موبایل", () => {
    expect(normalizeMobile("۰۹۱۲ ۱۲۳ ۴۵۶۷")).toBe("09121234567");
    expect(normalizeMobile("+989121234567")).toBe("09121234567");
    expect(normalizeMobile("0212345678")).toBe("");
  });
  it("نامک", () => {
    expect(slugify("Satin Dress  ۲")).toBe("satin-dress-۲");
    expect(slugify("<script>")).toBe("script");
  });
  it("اعداد فارسی و عربی با جداکننده", () => {
    expect(parseNonNegInt("۷٬۰۰۰٬۰۰۰")).toBe(7000000);
    expect(parseNonNegInt("١٢٣٤")).toBe(1234);
    expect(parseNonNegInt("۰")).toBe(0);
    expect(parseNonNegInt("", 5)).toBe(5);
  });
});

import { cleanBilling, validNationalCode } from "../src/lib/billing";
describe("اطلاعات فاکتور رسمی", () => {
  it("کد ملی با رقم کنترل", () => {
    expect(validNationalCode("0499370899")).toBe(true);
    expect(validNationalCode("0499370898")).toBe(false);
    expect(validNationalCode("1111111111")).toBe(false);
  });
  it("حقوقی: شناسهٔ ملی و کد اقتصادی لازم است؛ ارقام فارسی پذیرفته می‌شود", () => {
    const r = cleanBilling({ type: "company", name: "شرکت نمونه", nationalId: "۱۰۱۰۰۰۰۰۰۰۰", economicCode: "۴۱۱۱۱۱۱۱۱۱۱۱", postcode: "1234567890", address: "تهران، خیابان آزادی، پلاک ۱" });
    expect(r.errors).toEqual([]);
    expect(r.billing.nationalId).toBe("10100000000");
    expect(cleanBilling({ type: "company", name: "شرکت", postcode: "1", address: "x" }).errors.length).toBeGreaterThan(2);
  });
});

describe("کد اقتصادی الزامی", () => {
  it("حقیقی بدون کد اقتصادی رد می‌شود", () => {
    const base = { type: "person", name: "مریم آزمون", nationalCode: "0499370899", postcode: "1234567890", address: "تهران، خیابان انقلاب، پلاک ۵" };
    expect(cleanBilling(base).errors).toContain("کد اقتصادی را وارد کنید.");
    expect(cleanBilling({ ...base, economicCode: "۰۴۹۹۳۷۰۸۹۹" }).errors).toEqual([]);
    expect(cleanBilling({ ...base, economicCode: "123" }).errors[0]).toMatch(/کد اقتصادی درست نیست/);
  });
});
