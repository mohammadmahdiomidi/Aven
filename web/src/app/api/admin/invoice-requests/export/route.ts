/**
 * خروجی CSV درخواست‌های فاکتور رسمی (آماده برای ورود به سامانهٔ مودیان / شرکت معتمد).
 * /api/admin/invoice-requests/export?status=requested|issued|rejected|all
 */
import { desc, eq } from "drizzle-orm";
import { can, getAdmin } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { toJalaliInput } from "@/lib/format";

const ST: Record<string, string> = { requested: "در انتظار", issued: "صادر شد", rejected: "رد شد" };

export async function GET(req: Request) {
  const a = await getAdmin();
  if (!a || !can(a.role, "orders")) return new Response("forbidden", { status: 403 });
  const status = new URL(req.url).searchParams.get("status") || "requested";
  const db = await getDb();
  const base = db
    .select({ r: schema.invoiceRequests, o: schema.orders })
    .from(schema.invoiceRequests)
    .innerJoin(schema.orders, eq(schema.invoiceRequests.orderId, schema.orders.id));
  const rows = await (status in ST ? base.where(eq(schema.invoiceRequests.status, status)) : base)
    .orderBy(desc(schema.invoiceRequests.createdAt))
    .limit(1000);

  const esc = (s: unknown) => `"${String(s ?? "").replace(/"/g, '""').replace(/^[=+\-@]/, "'$&")}"`;
  const head = [
    "شماره سفارش",
    "تاریخ پرداخت",
    "تاریخ درخواست",
    "وضعیت درخواست",
    "نوع خریدار",
    "نام / شرکت",
    "کد ملی",
    "شناسه ملی",
    "کد اقتصادی",
    "شماره ثبت",
    "کد پستی",
    "نشانی",
    "تلفن",
    "موبایل سفارش",
    "مبلغ بدون مالیات (تومان)",
    "مالیات بر ارزش افزوده (تومان)",
    "مبلغ کل (تومان)",
    "شماره مالیاتی",
  ];
  const lines = rows.map(({ r, o }) => {
    const b = r.billing ?? {};
    const gross = o.total + o.giftCardAmount;
    const net = Math.max(0, gross - o.vat);
    return [
      o.number,
      toJalaliInput(o.paidAt ?? o.createdAt),
      toJalaliInput(r.createdAt),
      ST[r.status] ?? r.status,
      b.type === "company" ? "حقوقی" : "حقیقی",
      b.name ?? "",
      b.nationalCode ?? "",
      b.nationalId ?? "",
      b.economicCode ?? "",
      b.registrationNo ?? "",
      b.postcode ?? "",
      b.address ?? "",
      b.phone ?? "",
      o.mobile,
      net,
      o.vat,
      gross,
      o.taxId,
    ]
      .map(esc)
      .join(",");
  });
  const csv = "\uFEFF" + [head.map(esc).join(","), ...lines].join("\n");
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="aven-official-invoices-${status}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
