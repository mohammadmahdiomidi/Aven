/** کمک‌کننده‌های پنل: الزام ورود مدیر و بررسی دسترسی نقش. */
import "server-only";
import { redirect } from "next/navigation";
import { can, getAdmin } from "./auth";

export async function requireAdmin(area?: Parameters<typeof can>[1]) {
  const a = await getAdmin();
  if (!a) redirect("/admin/login");
  if (area && !can(a.role, area)) redirect("/admin?denied=1");
  return a;
}

/** برای server action ها: خطا به‌جای redirect. */
export async function adminFor(area: Parameters<typeof can>[1]) {
  const a = await getAdmin();
  if (!a || !can(a.role, area)) throw new Error("دسترسی ندارید");
  return a;
}
