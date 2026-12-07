/** تاریخچهٔ کارهای مدیران (پنل › دسترسی › تاریخچهٔ کارها). */
import "server-only";
import { clientInfo } from "./auth";
import { getDb, schema } from "./db";

export async function logAdmin(adminId: number | null, action: string, target = "", detail = "") {
  try {
    const { ip } = await clientInfo().catch(() => ({ ip: "" }));
    const db = await getDb();
    await db.insert(schema.adminLog).values({ adminId, action, target: target.slice(0, 120), detail: detail.slice(0, 500), ip });
  } catch {
    /* ثبت تاریخچه نباید کار اصلی را خراب کند */
  }
}
