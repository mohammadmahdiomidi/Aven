import { describe, expect, it } from "vitest";
import { base32, newSecret, openSecret, readToken, sealSecret, signToken, totp, verifyTotp } from "../src/lib/totp";

describe("ورود دومرحله‌ای (TOTP)", () => {
  it("بردارهای آزمون RFC 6238 (SHA-1)", () => {
    const sec = base32(Buffer.from("12345678901234567890"));
    expect(totp(sec, Math.floor(59 / 30))).toBe("287082");
    expect(totp(sec, Math.floor(1111111109 / 30))).toBe("081804");
    expect(totp(sec, Math.floor(1234567890 / 30))).toBe("005924");
  });
  it("پذیرش کد درست و رد کد تکراری", () => {
    const s = newSecret();
    const step = verifyTotp(s, totp(s));
    expect(step).toBeGreaterThan(0);
    expect(verifyTotp(s, totp(s), step)).toBe(0);
    expect(verifyTotp(s, "000000x")).toBe(0);
  });
  it("رمزگذاری کلید و امضای توکن", () => {
    const s = newSecret();
    expect(openSecret(sealSecret(s))).toBe(s);
    expect(openSecret("v1.garbage")).toBe("");
    const t = signToken("5", 60);
    expect(readToken(t)).toBe("5");
    expect(readToken(t + "x")).toBeNull();
    expect(readToken(signToken("5", -1))).toBeNull();
  });
});
