/** اطلاعات خریدار برای فاکتور رسمی: پاک‌سازی و بررسی. */
import type { Billing } from "./db/schema";
import { toLatinDigits } from "./format";

const digits = (v: unknown) => toLatinDigits(String(v ?? "")).replace(/\D/g, "");
const text = (v: unknown, n: number) => String(v ?? "").trim().replace(/\s+/g, " ").slice(0, n);

/** کد ملی ایران (۱۰ رقم با رقم کنترل). */
export function validNationalCode(c: string) {
  if (!/^\d{10}$/.test(c) || /^(\d)\1{9}$/.test(c)) return false;
  const sum = c.slice(0, 9).split("").reduce((a, d, i) => a + Number(d) * (10 - i), 0) % 11;
  const chk = Number(c[9]);
  return sum < 2 ? chk === sum : chk === 11 - sum;
}

export function cleanBilling(input: Record<string, unknown>): { billing: Billing; errors: string[] } {
  const type = input.type === "company" ? "company" : "person";
  const b: Billing = {
    type,
    name: text(input.name, 120),
    nationalCode: type === "person" ? digits(input.nationalCode).slice(0, 10) : "",
    nationalId: type === "company" ? digits(input.nationalId).slice(0, 11) : "",
    economicCode: digits(input.economicCode).slice(0, 14),
    registrationNo: type === "company" ? text(toLatinDigits(String(input.registrationNo ?? "")), 30) : "",
    postcode: digits(input.postcode).slice(0, 10),
    address: text(input.address, 300),
    phone: digits(input.phone).slice(0, 13),
  };
  const errors: string[] = [];
  if ((b.name ?? "").length < 3) errors.push(type === "company" ? "نام شرکت را وارد کنید." : "نام و نام خانوادگی را وارد کنید.");
  if (type === "person" && !validNationalCode(b.nationalCode ?? "")) errors.push("کد ملی درست نیست.");
  if (type === "company" && !/^\d{11}$/.test(b.nationalId ?? "")) errors.push("شناسهٔ ملی شرکت باید ۱۱ رقم باشد.");
  if (type === "company" && !b.economicCode) errors.push("کد اقتصادی را وارد کنید.");
  if (b.economicCode && !/^\d{10,14}$/.test(b.economicCode)) errors.push("کد اقتصادی درست نیست.");
  if (!/^\d{10}$/.test(b.postcode ?? "")) errors.push("کد پستی ۱۰ رقمی را وارد کنید.");
  if ((b.address ?? "").length < 10) errors.push("نشانی کامل را وارد کنید.");
  if (b.phone && !/^0\d{10}$/.test(b.phone)) errors.push("تلفن را به شکل ۰۲۱۱۲۳۴۵۶۷۸ یا ۰۹۱۲۱۲۳۴۵۶۷ وارد کنید.");
  return { billing: b, errors };
}
