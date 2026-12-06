/** خواندن امن مقدارهای فرم پنل (FormData) با تبدیل ارقام فارسی. */
import { parseJalali, toLatinDigits } from "./format";

export const str = (fd: FormData, k: string, max = 2000) => String(fd.get(k) ?? "").trim().slice(0, max);
export const bool = (fd: FormData, k: string) => fd.get(k) === "on" || fd.get(k) === "1";
/** عدد صحیح؛ کاماها و جداکننده‌ها حذف می‌شوند. خالی → def */
export function int(fd: FormData, k: string, def = 0) {
  const s = toLatinDigits(String(fd.get(k) ?? "")).replace(/[^\d-]/g, "");
  const n = parseInt(s, 10);
  return Number.isFinite(n) ? n : def;
}
export function intOrNull(fd: FormData, k: string) {
  const s = toLatinDigits(String(fd.get(k) ?? "")).replace(/[^\d-]/g, "");
  if (!s) return null;
  const n = parseInt(s, 10);
  return Number.isFinite(n) && n > 0 ? n : null;
}
/** فهرست شناسه‌ها از «1,2,3» */
export const ids = (fd: FormData, k: string) =>
  String(fd.get(k) ?? "")
    .split(",")
    .map(Number)
    .filter((n) => Number.isInteger(n) && n > 0)
    .slice(0, 200);
export const jdate = (fd: FormData, k: string, endOfDay = false) => parseJalali(str(fd, k), endOfDay);
