"use server";
import { logAdmin } from "@/lib/audit";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { adminFor } from "@/lib/admin";
import { getDb, schema } from "@/lib/db";
import { str } from "@/lib/form";
import { addEvent, setStatus } from "@/lib/orders";

export async function updateOrder(id: number, fd: FormData) {
  const a = await adminFor("orders");
  const db = await getDb();
  const o = await db.query.orders.findFirst({ where: eq(schema.orders.id, id) });
  if (!o) redirect("/admin/orders");
  let err = "";
  try {
    const status = str(fd, "status", 30);
    const trackingCode = str(fd, "trackingCode", 60);
    if (status !== o.status || trackingCode !== o.trackingCode) {
      if (status === "shipped" && !trackingCode && o.status !== "shipped") throw new Error("برای «ارسال شد» کد رهگیری پستی را وارد کنید.");
      await setStatus(id, status, a.id, { trackingCode });
      await logAdmin(a.id, "order.status", o.number, `${o.status} → ${status}${trackingCode ? ` (${trackingCode})` : ""}`);
    }
    const taxId = str(fd, "taxId", 60);
    const adminNote = str(fd, "adminNote", 4000);
    if (taxId !== o.taxId || adminNote !== o.adminNote) {
      await db.update(schema.orders).set({ taxId, adminNote, updatedAt: new Date() }).where(eq(schema.orders.id, id));
      await logAdmin(a.id, "order.note", o.number);
      if (taxId !== o.taxId) await addEvent(id, `شمارهٔ مالیاتی ثبت شد: ${taxId || "—"}`, a.id);
    }
  } catch (e) {
    err = e instanceof Error ? e.message : "خطا";
  }
  redirect(`/admin/orders/${id}?${err ? `err=${encodeURIComponent(err)}` : "ok=1"}`);
}

export async function markPaidManual(id: number, fd: FormData) {
  const a = await adminFor("orders");
  const ref = str(fd, "ref", 100);
  if (!ref) redirect(`/admin/orders/${id}?err=${encodeURIComponent("شمارهٔ پیگیری یا توضیح پرداخت را وارد کنید.")}`);
  const { markPaid } = await import("@/lib/orders");
  const db = await getDb();
  await db.update(schema.orders).set({ gateway: "manual" }).where(eq(schema.orders.id, id));
  await markPaid(id, `دستی: ${ref}`);
  await addEvent(id, "پرداخت به‌صورت دستی ثبت شد", a.id);
  await logAdmin(a.id, "order.paid_manual", `order:${id}`, ref);
  redirect(`/admin/orders/${id}?ok=${encodeURIComponent("پرداخت ثبت شد.")}`);
}

export async function resendReceipt(id: number) {
  const a = await adminFor("orders");
  const { sendReceipt } = await import("@/lib/receipt");
  const r = await sendReceipt(id, a.id).catch((e) => ({ ok: false, detail: e instanceof Error ? e.message : "خطا" }));
  redirect(`/admin/orders/${id}?${r.ok ? `ok=${encodeURIComponent("رسید و فاکتور ایمیل شد.")}` : `err=${encodeURIComponent(`ایمیل ارسال نشد: ${r.detail}`)}`}`);
}
