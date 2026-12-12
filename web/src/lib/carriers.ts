/**
 * لایهٔ یکپارچهٔ اتصال به وب‌سرویس شرکت‌های حمل‌ونقل (تیپاکس و پست) برای صدور خودکار بارنامه.
 * پس از عقد قرارداد و دریافت مستندات API و کلیدها، فقط آدرس‌های نهایی endpoint در همین فایل تکمیل می‌شوند.
 */
import "server-only";
import type { OrderRow } from "./orders";

export type CarrierKind = "tipax" | "post";

export type WaybillRequest = {
  carrier: CarrierKind;
  order: Pick<OrderRow, "id" | "number" | "name" | "mobile" | "province" | "city" | "address" | "postcode" | "total">;
  weightGrams: number;
  parcelCount?: number;
  sender: {
    name: string;
    phone: string;
    province: string;
    city: string;
    address: string;
    postcode: string;
  };
  credentials: {
    apiKey: string;
    username?: string;
    password?: string;
    contractCode?: string;
  };
};

export type WaybillResult =
  | { ok: true; trackingCode: string; labelUrl?: string; raw?: unknown }
  | { ok: false; error: string };

/** تبدیل اطلاعات سفارش به بدنهٔ استاندارد بارنامه. */
export function buildWaybillPayload(req: WaybillRequest) {
  return {
    referenceNumber: req.order.number,
    weightGrams: Math.max(100, Math.round(req.weightGrams || 700)),
    parcelCount: Math.max(1, req.parcelCount ?? 1),
    declaredValueRial: req.order.total * 10,
    sender: req.sender,
    receiver: {
      name: req.order.name,
      mobile: req.order.mobile,
      province: req.order.province,
      city: req.order.city,
      address: req.order.address,
      postcode: req.order.postcode,
    },
  };
}

/** صدور بارنامه از طریق وب‌سرویس شرکت حمل (نیازمند قرارداد و کلید API فعال). */
export async function issueWaybill(req: WaybillRequest): Promise<WaybillResult> {
  if (!req.credentials.apiKey) {
    return { ok: false, error: `کلید API برای ${req.carrier === "tipax" ? "تیپاکس" : "پست"} تنظیم نشده است.` };
  }
  const baseUrl =
    req.carrier === "tipax"
      ? process.env.TIPAX_API_URL || ""
      : process.env.POST_API_URL || "";
  if (!baseUrl) {
    return {
      ok: false,
      error: `نشانی وب‌سرویس ${req.carrier === "tipax" ? "تیپاکس (TIPAX_API_URL)" : "پست (POST_API_URL)"} پس از دریافت مستندات قرارداد در /etc/aven/aven.env تنظیم شود.`,
    };
  }
  try {
    const res = await fetch(`${baseUrl.replace(/\/$/, "")}/orders`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${req.credentials.apiKey}`,
      },
      body: JSON.stringify(buildWaybillPayload(req)),
      signal: AbortSignal.timeout(25000),
    });
    const j = (await res.json().catch(() => ({}))) as { trackingCode?: string; barcode?: string; labelUrl?: string; message?: string };
    const code = j.trackingCode || j.barcode || "";
    if (res.ok && code) return { ok: true, trackingCode: code, labelUrl: j.labelUrl, raw: j };
    return { ok: false, error: j.message || `خطای وب‌سرویس حمل (${res.status})` };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "خطای اتصال به وب‌سرویس حمل" };
  }
}
