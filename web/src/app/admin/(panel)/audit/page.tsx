import { desc, eq } from "drizzle-orm";
import { requireAdmin } from "@/lib/admin";
import { getDb, schema } from "@/lib/db";
import { jdatetime } from "@/lib/format";
import { Pager, type SP } from "@/components/admin/Flash";

export const metadata = { title: "تاریخچهٔ کارها" };

const LABEL: Record<string, string> = {
  login: "ورود", "login.failed": "ورود ناموفق", "login.2fa_failed": "کد دومرحله‌ای نادرست",
  "2fa.enable": "روشن کردن ورود دومرحله‌ای", "2fa.disable": "خاموش کردن ورود دومرحله‌ای", "2fa.reset": "خاموش کردن ۲مرحله‌ای مدیر دیگر",
  "product.save": "ذخیرهٔ محصول", "product.delete": "حذف/بایگانی محصول", "stock.update": "تغییر موجودی",
  "order.status": "تغییر وضعیت سفارش", "order.manual": "سفارش دستی", "order.paid_manual": "ثبت پرداخت دستی", "order.note": "یادداشت/شمارهٔ مالیاتی",
  "settings.save": "تغییر تنظیمات", "coupon.save": "ذخیرهٔ کد تخفیف", "coupon.delete": "حذف کد تخفیف",
  "giftcard.create": "ساخت کارت هدیه", "giftcard.toggle": "فعال/غیرفعال کارت هدیه", "return.status": "مرجوعی/تعویض",
  "admin.create": "ساخت مدیر", "admin.update": "تغییر مدیر", "promotion.save": "ذخیرهٔ تخفیف خودکار", "promotion.delete": "حذف تخفیف خودکار",
  "journal.save": "ذخیرهٔ مقاله", "invoice.official": "فاکتور رسمی", "journal.delete": "حذف مقاله",
};

export default async function Audit({ searchParams }: { searchParams: SP }) {
  await requireAdmin("admins");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const db = await getDb();
  const rows = await db
    .select({ l: schema.adminLog, u: schema.admins.username, n: schema.admins.name })
    .from(schema.adminLog)
    .leftJoin(schema.admins, eq(schema.adminLog.adminId, schema.admins.id))
    .orderBy(desc(schema.adminLog.id))
    .limit(101)
    .offset((page - 1) * 100);
  return (
    <>
      <div className="ad-top"><h1>تاریخچهٔ کارهای مدیران</h1></div>
      <p className="note" style={{ marginTop: -8 }}>چه کسی، چه وقت، چه کاری کرد. تغییر وضعیت هر سفارش در تاریخچهٔ خود سفارش هم هست.</p>
      <div className="box scroll">
        <table className="tbl">
          <thead><tr><th>زمان</th><th>مدیر</th><th>کار</th><th>مورد</th><th>جزئیات</th><th>IP</th></tr></thead>
          <tbody>
            {rows.slice(0, 100).map(({ l, u, n }) => (
              <tr key={l.id} style={l.action.includes("failed") ? { background: "#FBF1EF" } : undefined}>
                <td>{jdatetime(l.createdAt)}</td>
                <td>{n || u || "—"}</td>
                <td>{LABEL[l.action] ?? l.action}</td>
                <td className="ltr note">{l.target}</td>
                <td className="note">{l.detail}</td>
                <td className="ltr note">{l.ip}</td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={6} className="note">چیزی ثبت نشده.</td></tr>}
          </tbody>
        </table>
      </div>
      <Pager page={page} more={rows.length > 100} base="/admin/audit" />
    </>
  );
}
