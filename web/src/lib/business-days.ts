import { parseJalali, toJalaliInput, toLatinDigits } from "./format";

// تاریخ‌های مدنی ایران از ۱۴۰۲ به بعد، بدون تغییر ساعت تابستانی.
const day = 86_400_000;
const offset = 3.5 * 3_600_000;
const localDay = (d: Date) => Math.floor((d.getTime() + offset) / day);

export function invalidHoliday(input: string) {
  return toLatinDigits(input).split(/[\s,،]+/).find(s => {
    if (!s) return false;
    const date = parseJalali(s);
    const padded = s.split(/[./-]/).map(n => n.padStart(2, "0")).join("/");
    return !date || toJalaliInput(date, false) !== padded;
  });
}

export function calendar(holidays: string) {
  const closed = new Set(holidays.split(/[\s,،]+/).map((s) => parseJalali(s)).filter((d): d is Date => !!d).map(localDay));
  return (date: Date) => {
    const n = localDay(date);
    return new Date(n * day).getUTCDay() !== 5 && !closed.has(n);
  };
}

export function returnDays(days: number) {
  return Math.max(7, Math.trunc(days) || 7);
}

// آخرین روز مجاز را کامل حساب می‌کنیم. روز تحویل در شمارش نیست.
export function returnExpired(delivered: Date, now: Date, days: number, holidays: string) {
  const working = calendar(holidays);
  let remaining = returnDays(days);
  for (let n = localDay(delivered) + 1; n < localDay(now); n++) {
    if (working(new Date(n * day)) && --remaining === 0) return true;
  }
  return false;
}

const normalize = (s: string) => s.replace(/ي/g, "ی").replace(/ك/g, "ک").replace(/[\s‌]+/g, "");
export function servesDestination(
  method: { provinces: string; cities: string; cutoffHour: number },
  province: string, city: string, now: Date, working: (d: Date) => boolean,
) {
  const matches = (list: string, input: string) => !!normalize(input) && list.split(/[,،]/).some(s => normalize(s) === normalize(input));
  if (method.provinces !== "all" && !matches(method.provinces, province)) return false;
  if (method.cities && !matches(method.cities, city)) return false;
  return !method.cutoffHour || (working(now) && new Date(now.getTime() + offset).getUTCHours() < method.cutoffHour);
}

export function estimateDelivery(now: Date, min: number, max: number, working: (d:Date) => boolean) {
  function add(days: number) {
    let n = localDay(now);
    let count = Math.max(0, Math.trunc(days));
    while (count > 0) {
      n++;
      if (working(new Date(n * day))) count--;
    }
    return new Date(n * day);
  }
  if (![min,max].every(Number.isFinite) || min < 0 || max < min || max > 365) return null;
  const first = add(min), last = add(max);
  const fmt = new Intl.DateTimeFormat("fa-IR-u-ca-persian", { weekday:"long", day:"numeric", month:"long", timeZone:"Asia/Tehran" });
  return { label: min === max ? fmt.format(last) : fmt.format(first) + " تا " + fmt.format(last), latest: toJalaliInput(last,false) };
}

export function deadlineMessage(input: string, latest: string | undefined) {
  if (!input.trim()) return "";
  const d = parseJalali(input);
  if (!d || invalidHoliday(input)) return "تاریخ شمسی را مانند ۱۴۰۵/۰۹/۲۸ بنویسید.";
  if (!latest) return "برای زمان دقیق با پشتیبانی هماهنگ کنید.";
  const event = toJalaliInput(d,false);
  if (latest >= event) return "ممکن است تا پیش از این تاریخ نرسد. روش سریع‌تر را بررسی کنید.";
  return "طبق برآورد، پیش از این تاریخ می‌رسد. زمان تحویل قطعی نیست.";
}
