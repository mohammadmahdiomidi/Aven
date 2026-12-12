/** قالب‌بندی عدد، پول و تاریخ (ارقام فارسی، تقویم شمسی). در سرور و مرورگر هر دو قابل استفاده است. */

const nf = new Intl.NumberFormat("fa-IR");

export const fa = (n: number | string) => (typeof n === "number" ? nf.format(n) : String(n).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[+d]));

export const toman = (n: number) => `${nf.format(Math.round(n))} تومان`;

export const toLatinDigits = (s: string) =>
  s.replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));

/** تبدیل ورودی عددی (با ارقام فارسی/عربی و جداکنندهٔ هزارگان) به عدد صحیح نامنفی. */
export function parseNonNegInt(input: unknown, fallback = 0): number {
  const clean = toLatinDigits(String(input ?? "")).replace(/\D/g, "");
  if (!clean) return fallback;
  const n = Number(clean);
  return Number.isFinite(n) ? Math.max(0, Math.floor(n)) : fallback;
}

const dateFmt = new Intl.DateTimeFormat("fa-IR-u-ca-persian", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: "Asia/Tehran" });
const dateTimeFmt = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Tehran",
});

export const jdate = (d: Date | string | null | undefined) => (d ? dateFmt.format(new Date(d)) : "");
export const jdatetime = (d: Date | string | null | undefined) => (d ? dateTimeFmt.format(new Date(d)) : "");

/** موبایل ایرانی به شکل 09xxxxxxxxx یا رشتهٔ خالی. */
export function normalizeMobile(input: string): string {
  const digits = toLatinDigits(input || "").replace(/\D/g, "");
  const m = digits.match(/^(?:98|0098)?0?(9\d{9})$/);
  return m ? `0${m[1]}` : "";
}

export function isEmail(s: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s.trim());
}

/** نامک انگلیسی/فارسی امن برای نشانی. */
export function slugify(s: string) {
  return s
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, "-")
    .replace(/[^\p{L}\p{N}-]+/gu, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

export const ORDER_STATUS: Record<string, string> = {
  pending_payment: "در انتظار پرداخت",
  paid: "پرداخت‌شده",
  processing: "در حال آماده‌سازی",
  shipped: "ارسال شد",
  delivered: "تحویل شد",
  cancelled: "لغو شد",
  refunded: "بازپرداخت شد",
  failed: "پرداخت ناموفق",
};

export const PROVINCES = [
  "تهران", "البرز", "اصفهان", "فارس", "خراسان رضوی", "آذربایجان شرقی", "آذربایجان غربی", "اردبیل", "ایلام", "بوشهر",
  "چهارمحال و بختیاری", "خراسان جنوبی", "خراسان شمالی", "خوزستان", "زنجان", "سمنان", "سیستان و بلوچستان", "قزوین", "قم",
  "کردستان", "کرمان", "کرمانشاه", "کهگیلویه و بویراحمد", "گلستان", "گیلان", "لرستان", "مازندران", "مرکزی", "هرمزگان", "همدان", "یزد",
];

/* ---------- تبدیل تاریخ شمسی ↔ میلادی (برای ورودی‌های پنل مثل «۱۴۰۵/۰۹/۱۵») ---------- */
function div(a: number, b: number) {
  return Math.trunc(a / b);
}
/** الگوریتم استاندارد jalaali (بازهٔ سال‌های ۱ تا ۳۱۷۷). */
function jalCal(jy: number) {
  const breaks = [-61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178];
  const gy = jy + 621;
  let leapJ = -14;
  let jp = breaks[0];
  let jump = 0;
  for (let i = 1; i < breaks.length; i++) {
    const jm = breaks[i];
    jump = jm - jp;
    if (jy < jm) break;
    leapJ = leapJ + div(jump, 33) * 8 + div(jump % 33, 4);
    jp = jm;
  }
  let n = jy - jp;
  leapJ = leapJ + div(n, 33) * 8 + div((n % 33) + 3, 4);
  if (jump % 33 === 4 && jump - n === 4) leapJ += 1;
  const leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
  const march = 20 + leapJ - leapG;
  if (jump - n < 6) n = n - jump + div(jump + 4, 33) * 33;
  let leap = (((n + 1) % 33) - 1) % 4;
  if (leap === -1) leap = 4;
  return { gy, march, leap };
}
function g2d(gy: number, gm: number, gd: number) {
  let d = div((gy + div(gm - 8, 6) + 100100) * 1461, 4) + div(153 * ((gm + 9) % 12) + 2, 5) + gd - 34840408;
  d = d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
  return d;
}
function d2g(jdn: number) {
  let j = 4 * jdn + 139361631;
  j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
  const i = div(j % 1461, 4) * 5 + 308;
  const gd = div(i % 153, 5) + 1;
  const gm = (div(i, 153) % 12) + 1;
  const gy = div(j, 1461) - 100100 + div(8 - gm, 6);
  return { gy, gm, gd };
}
function j2d(jy: number, jm: number, jd: number) {
  const r = jalCal(jy);
  return g2d(r.gy, 3, r.march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1;
}
function d2j(jdn: number) {
  const gy = d2g(jdn).gy;
  let jy = gy - 621;
  const r = jalCal(jy);
  const jdn1f = g2d(gy, 3, r.march);
  let k = jdn - jdn1f;
  if (k >= 0) {
    if (k <= 185) return { jy, jm: 1 + div(k, 31), jd: (k % 31) + 1 };
    k -= 186;
  } else {
    jy -= 1;
    k += 179;
    if (r.leap === 1) k += 1;
  }
  return { jy, jm: 7 + div(k, 30), jd: (k % 30) + 1 };
}

/** «۱۴۰۵/۰۹/۱۵» (و اختیاری «۱۴:۳۰») به زمان (ساعت تهران). نامعتبر → null. */
export function parseJalali(input: string, endOfDay = false): Date | null {
  const s = toLatinDigits(input || "").trim();
  const m = s.match(/^(\d{4})[/\-.](\d{1,2})[/\-.](\d{1,2})(?:\s+(\d{1,2}):(\d{2}))?$/);
  if (!m) return null;
  const [jy, jm, jd] = [+m[1], +m[2], +m[3]];
  if (jm < 1 || jm > 12 || jd < 1 || jd > 31 || jy < 1300 || jy > 1500) return null;
  const g = d2g(j2d(jy, jm, jd));
  const hh = m[4] ? +m[4] : endOfDay ? 23 : 0;
  const mm = m[5] ? +m[5] : endOfDay ? 59 : 0;
  // ایران از ۱۴۰۱ ساعت تابستانی ندارد: همیشه +03:30
  const iso = `${g.gy}-${String(g.gm).padStart(2, "0")}-${String(g.gd).padStart(2, "0")}T${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}:00+03:30`;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** زمان به «1405/09/15 14:30» با ارقام لاتین (برای مقدار ورودی‌های پنل). */
export function toJalaliInput(d: Date | null | undefined, withTime = true): string {
  if (!d) return "";
  const t = new Date(new Date(d).getTime() + 3.5 * 3600000); // ساعت تهران
  const j = d2j(g2d(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate()));
  const date = `${j.jy}/${String(j.jm).padStart(2, "0")}/${String(j.jd).padStart(2, "0")}`;
  return withTime ? `${date} ${String(t.getUTCHours()).padStart(2, "0")}:${String(t.getUTCMinutes()).padStart(2, "0")}` : date;
}
