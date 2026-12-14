import { describe, expect, it } from "vitest";
import { calendar, invalidHoliday, returnDays, returnExpired, servesDestination } from "../src/lib/business-days";

const tehran = (iso: string) => new Date(iso + "+03:30");
const courier = { provinces: "تهران", cities: "تهران، اسلام‌شهر", cutoffHour: 16 };
const serves = (city: string, time: string, holidays = "") =>
  servesDestination(courier, "تهران", city, tehran(time), calendar(holidays));

describe("ارسال محلی", () => {
  it("شهر و استان باید هر دو مطابق باشند", () => {
    expect(serves("", "2026-12-14T12:00")).toBe(false);
    expect(serves("شهریار", "2026-12-14T12:00")).toBe(false);
    expect(serves("اسلام شهر", "2026-12-14T12:00")).toBe(true);
    expect(servesDestination(courier, "البرز", "تهران", tehran("2026-12-14T12:00"), calendar(""))).toBe(false);
  });
  it("اعتبارسنجی تعطیلات پنل با رقم فارسی و تاریخ ناممکن", () => {
    expect(invalidHoliday("۱۴۰۵/۹/۲۳، 1405/01/01")).toBeUndefined();
    expect(invalidHoliday("1405/01/01\n1405/08/31")).toBe("1405/08/31");
  });
  it("پیش از ۱۶ به وقت تهران", () => {
    expect(serves("تهران", "2026-12-14T15:59")).toBe(true);
    expect(serves("تهران", "2026-12-14T16:00")).toBe(false);
  });
  it("جمعه و تعطیلی ثبت‌شده", () => {
    expect(serves("تهران", "2026-12-11T09:00")).toBe(false);
    expect(serves("تهران", "2026-12-14T09:00", "۱۴۰۵/۰۹/۲۳")).toBe(false);
  });
  it("ارسال عادی محدودیت ساعتی ندارد", () => {
    expect(servesDestination({ provinces: "all", cities: "", cutoffHour: 0 }, "فارس", "شیراز", tehran("2026-12-11T23:00"), calendar(""))).toBe(true);
  });
});

describe("مهلت مرجوعی", () => {
  const received = tehran("2026-12-06T09:00"); // یکشنبه
  it("از روز بعد شروع می‌شود و تا پایان هفتمین روز کاری فرصت هست", () => {
    expect(returnDays(2)).toBe(7);
    expect(returnExpired(received, tehran("2026-12-14T23:59:59"), 2, "")).toBe(false);
    expect(returnExpired(received, tehran("2026-12-15T00:00"), 7, "")).toBe(true);
  });
  it("تعطیل رسمی و مهلت طولانی‌تر فروشگاه را لحاظ می‌کند", () => {
    expect(returnExpired(received, tehran("2026-12-15T15:00"), 7, "۱۴۰۵/۰۹/۲۳")).toBe(false);
    expect(returnExpired(received, tehran("2026-12-16T00:00"), 7, "۱۴۰۵/۰۹/۲۳")).toBe(true);
    expect(returnExpired(received, tehran("2026-12-16T00:00"), 14, "")).toBe(false);
  });
});
