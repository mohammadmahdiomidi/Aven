import { describe, expect, it } from "vitest";
import { calendar, estimateDelivery, deadlineMessage } from "../src/lib/business-days";
import { matchGarment } from "../src/lib/fit";

describe("مقایسه با لباس مشابه", () => {
  const rows = [
    {size:"S", bust:92, waist:76},
    {size:"M", bust:97, waist:81},
    {size:"L", bust:102},
  ];
  it("اختلاف واقعی با علامت و دقت یک دهم", () => {
    const matches = matchGarment(rows, ["S","M","L"], {bust:96.7,waist:82});
    expect(matches.map(r=>r.size)).toEqual(["M","S"]);
    expect(matches[0].differences).toEqual([{key:"bust",delta:0.3},{key:"waist",delta:-1}]);
  });
  it("فقط سایزهای محصول و در تساوی به ترتیب تعریف‌شده", () => {
    expect(matchGarment(rows, ["M","S"], {bust:94.5}).map(r=>r.size)).toEqual(["M","S"]);
    expect(matchGarment(rows, ["S"], {bust:102})[0].size).toBe("S");
  });
  it("با دادهٔ ناقص یا نامعتبر نتیجه نمی‌سازد", () => {
    for (const target of [{length:60},{waist:0},{hip:-1},{bust:NaN},{bust:95,length:59}])
      expect(matchGarment(rows,["S","M","L"],target)).toEqual([]);
  });
});

describe("وعدهٔ تقریبی تحویل", () => {
  const now = new Date("2026-12-16T21:30:00Z"); // پنجشنبه تهران
  it("مرز روز تهران و جمعه را لحاظ می‌کند", () => {
    expect(estimateDelivery(now,0,0,calendar(""))?.latest).toBe("1405/09/26");
    expect(estimateDelivery(now,1,1,calendar(""))?.latest).toBe("1405/09/28");
  });
  it("تعطیلی اضافه را از بازه حذف می‌کند", () => {
    const delivery = estimateDelivery(now,1,2,calendar("۱۴۰۵/۰۹/۲۸"));
    expect(delivery?.latest).toBe("1405/09/30");
    expect(delivery?.label).toContain(" تا ");
  });
  it("بازهٔ ناسازگار را کنار می‌گذارد", () => {
    for (const [min,max] of [[5,4],[-1,0],[1,366],[1,NaN]]) expect(estimateDelivery(now,min,max,calendar(""))).toBeNull();
  });
  it("تنها تحویل پیش از روز مراسم را مناسب می‌داند", () => {
    const latest = "1405/09/28";
    expect(deadlineMessage("۱۴۰۵/۹/۲۸", latest)).toContain("نرسد");
    expect(deadlineMessage("۱۴۰۵/۹/۲۹", latest)).toContain("قطعی نیست");
    expect(deadlineMessage("1405/9/31", latest)).toContain("تاریخ شمسی");
    expect(deadlineMessage("۱۴۰۵/۹/۲۹", undefined)).toContain("پشتیبانی");
    expect(deadlineMessage("",latest)).toBe("");
  });
});
