/** کمک‌کننده‌های API: بررسی هم‌مبدأ بودن درخواست (در برابر CSRF) و پاسخ JSON. */
import "server-only";
import { NextResponse } from "next/server";

export function sameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin) return req.method === "GET";
  try {
    const raw = req.headers.get("x-forwarded-host") || req.headers.get("host") || "";
    const host = raw.split(",")[0].trim().toLowerCase();
    return !!host && new URL(origin).host.toLowerCase() === host;
  } catch {
    return false;
  }
}

export const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
export const forbidden = () => json({ ok: false, message: "درخواست نامعتبر" }, 403);

export async function body<T = Record<string, unknown>>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    return {} as T;
  }
}
