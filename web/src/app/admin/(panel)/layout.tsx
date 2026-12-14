import "@/styles/admin.css";
import { ROLES, can } from "@/lib/auth";
import { requireAdmin } from "@/lib/admin";
import { logout } from "../login/actions";
import { Nav } from "@/components/admin/Nav";

export const dynamic = "force-dynamic";
export const metadata = { title: { default: "پنل مدیریت", template: "%s — پنل Aven" }, robots: { index: false } };

const GROUPS: { title: string; area: Parameters<typeof can>[1]; items: [string, string][] }[] = [
  { title: "فروش", area: "orders", items: [["/admin", "پیشخوان"], ["/admin/orders", "سفارش‌ها"], ["/admin/orders/new", "ثبت سفارش دستی"], ["/admin/returns", "مرجوعی و تعویض"], ["/admin/invoice-requests", "فاکتور رسمی"], ["/admin/appointments", "مشاوره‌ها"], ["/admin/customers", "مشتری‌ها"], ["/admin/reports", "گزارش‌ها"], ["/admin/analytics", "آمار بازدید"]] },
  { title: "کاتالوگ", area: "catalog", items: [["/admin/products", "محصولات"], ["/admin/inventory", "موجودی"], ["/admin/categories", "دسته‌ها"], ["/admin/colors", "رنگ‌ها"], ["/admin/media", "رسانه‌ها"]] },
  { title: "بازاریابی", area: "marketing", items: [["/admin/coupons", "کدهای تخفیف"], ["/admin/promotions", "تخفیف خودکار"], ["/admin/links", "لینک‌های پیگیری"], ["/admin/searches", "جست‌وجوها"], ["/admin/gift-cards", "کارت‌های هدیه"], ["/admin/reviews", "نظرها"], ["/admin/carts", "سبدهای رهاشده"], ["/admin/restock", "منتظر موجودی"], ["/admin/subscribers", "خبرنامه"]] },
  { title: "محتوا", area: "content", items: [["/admin/content/home", "صفحهٔ اول"], ["/admin/content/menus", "منوها"], ["/admin/lookbook", "لوک‌بوک"], ["/admin/journal", "ژورنال"], ["/admin/settings/trust", "چرا Aven"], ["/admin/pages", "برگه‌ها"]] },
  { title: "تنظیمات", area: "settings", items: [["/admin/launch", "آمادگی افتتاح"], ["/admin/margins", "هزینه و حاشیهٔ فروش"], ["/admin/settings/store", "فروشگاه"], ["/admin/shipping", "ارسال"], ["/admin/settings/shop", "خرید و سایز"], ["/admin/settings/payment", "پرداخت"], ["/admin/settings/sms", "پیامک"], ["/admin/settings/email", "ایمیل"], ["/admin/settings/alerts", "هشدار و گزارش"], ["/admin/settings/marketing", "یادآوری و نظرها"], ["/admin/settings/giftCard", "کارت هدیه"], ["/admin/settings/privateSale", "فروش خصوصی"], ["/admin/settings/returns", "مرجوعی"], ["/admin/settings/consult", "مشاوره"], ["/admin/settings/referral", "دعوت از دوستان"], ["/admin/settings/birthday", "تبریک تولد"], ["/admin/settings/invoice", "فاکتور"], ["/admin/settings/loyalty", "باشگاه"], ["/admin/settings/seo", "سئو"]] },
  { title: "دسترسی", area: "admins", items: [["/admin/admins", "مدیران"], ["/admin/audit", "تاریخچهٔ کارها"]] },
];

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const a = await requireAdmin();
  const groups = GROUPS.filter((g) => can(a.role, g.area)).map((g) => ({ title: g.title, items: g.items }));
  return (
    <div className="ad">
      <aside className="ad-side">
        <a className="brand" href="/admin">Aven<small>COLLECTION</small></a>
        <Nav groups={groups} />
        <h6>حساب</h6>
        <a className="n" href="/admin/profile">رمز من</a>
        <a className="n" href="/" target="_blank" rel="noopener">دیدن سایت ↗</a>
        <form action={logout}><button className="n" style={{ background: "none", border: 0, color: "inherit", padding: "7px 12px" }}>خروج</button></form>
      </aside>
      <div className="ad-main">
        <div className="note" style={{ textAlign: "left", marginBottom: 6 }}>{a.name || a.username} · {ROLES[a.role as keyof typeof ROLES] ?? a.role}</div>
        {children}
      </div>
    </div>
  );
}
