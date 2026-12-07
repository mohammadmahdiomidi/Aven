/**
 * ورود دومرحله‌ای مدیران با کد ۶ رقمی اپ‌هایی مثل Google Authenticator (TOTP، RFC 6238، SHA-1، ۳۰ ثانیه).
 * کلید هر مدیر رمزگذاری‌شده (AES-256-GCM با کلیدی از APP_SECRET) در دیتابیس ذخیره می‌شود.
 * بازیابی (گم شدن گوشی): مالک در «مدیران» خاموشش می‌کند؛ یا روی سرور admin.sh (رمز تازه و خاموش شدن ۲FA).
 */
import crypto from "node:crypto";
import { appSecret } from "./secret";

const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
export function base32(buf: Buffer) {
  let bits = 0;
  let val = 0;
  let out = "";
  for (const b of buf) {
    val = (val << 8) | b;
    bits += 8;
    while (bits >= 5) {
      out += B32[(val >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += B32[(val << (5 - bits)) & 31];
  return out;
}
function unbase32(s: string) {
  const clean = s.replace(/=+$/, "").toUpperCase().replace(/[^A-Z2-7]/g, "");
  let bits = 0;
  let val = 0;
  const out: number[] = [];
  for (const c of clean) {
    val = (val << 5) | B32.indexOf(c);
    bits += 5;
    if (bits >= 8) {
      out.push((val >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

export const newSecret = () => base32(crypto.randomBytes(20));

export function totp(secret: string, step = Math.floor(Date.now() / 30000)) {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(step));
  const h = crypto.createHmac("sha1", unbase32(secret)).update(msg).digest();
  const o = h[h.length - 1] & 15;
  const n = (h.readUInt32BE(o) & 0x7fffffff) % 1_000_000;
  return String(n).padStart(6, "0");
}

/** کد درست است؟ (یک بازهٔ ۳۰ ثانیه‌ای قبل/بعد هم پذیرفته می‌شود). برمی‌گرداند شمارهٔ گام یا ۰. */
export function verifyTotp(secret: string, code: string, lastStep = 0) {
  const c = code.replace(/\D/g, "");
  if (c.length !== 6) return 0;
  const now = Math.floor(Date.now() / 30000);
  for (const s of [now - 1, now, now + 1]) {
    if (s > lastStep && crypto.timingSafeEqual(Buffer.from(totp(secret, s)), Buffer.from(c))) return s;
  }
  return 0;
}

export const otpauthUrl = (secret: string, account: string) =>
  `otpauth://totp/${encodeURIComponent(`Aven:${account}`)}?secret=${secret}&issuer=Aven%20Collection&algorithm=SHA1&digits=6&period=30`;

const key = () => crypto.createHash("sha256").update(`totp-key|${appSecret()}`).digest();
export function sealSecret(secret: string) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv("aes-256-gcm", key(), iv);
  const enc = Buffer.concat([c.update(secret, "utf8"), c.final()]);
  return `v1.${Buffer.concat([iv, c.getAuthTag(), enc]).toString("base64url")}`;
}
export function openSecret(sealed: string) {
  if (!sealed.startsWith("v1.")) return "";
  try {
    const b = Buffer.from(sealed.slice(3), "base64url");
    const d = crypto.createDecipheriv("aes-256-gcm", key(), b.subarray(0, 12));
    d.setAuthTag(b.subarray(12, 28));
    return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString("utf8");
  } catch {
    return "";
  }
}

/** امضای کوتاه‌مدت برای مرحلهٔ دوم ورود و برای فرم فعال‌سازی. */
export function signToken(payload: string, ttlSec: number) {
  const exp = Math.floor(Date.now() / 1000) + ttlSec;
  const body = `${payload}.${exp}`;
  return `${body}.${crypto.createHmac("sha256", appSecret()).update(`2fa|${body}`).digest("base64url")}`;
}
export function readToken(tok: string) {
  const i = tok.lastIndexOf(".");
  if (i < 0) return null;
  const body = tok.slice(0, i);
  const sig = Buffer.from(tok.slice(i + 1));
  const want = Buffer.from(crypto.createHmac("sha256", appSecret()).update(`2fa|${body}`).digest("base64url"));
  if (sig.length !== want.length || !crypto.timingSafeEqual(sig, want)) return null;
  const j = body.lastIndexOf(".");
  if (Number(body.slice(j + 1)) < Date.now() / 1000) return null;
  return body.slice(0, j);
}
