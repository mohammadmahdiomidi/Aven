import { redirect } from "next/navigation";
import { getCustomer } from "@/lib/auth";

const LINKS = [
  ["/account", "پیشخوان"],
  ["/account/orders", "سفارش‌ها"],
  ["/account/wishlist", "علاقه‌مندی‌ها"],
  ["/account/sizes", "اندازه‌های من"],
  ["/account/club", "باشگاه Aven"],
  ["/account/invite", "دعوت از دوستان"],
  ["/account/addresses", "نشانی‌ها"],
  ["/account/billing", "اطلاعات فاکتور رسمی"],
];

/** قاب صفحه‌های حساب؛ بدون ورود به صفحهٔ ورود می‌رود. */
export async function AccountShell({ path, title, children }: { path: string; title: string; children: React.ReactNode }) {
  const c = await getCustomer();
  if (!c) redirect(`/account?next=${encodeURIComponent(path)}`);
  return (
    <div className="w band">
      <h1 className="page-title">{title}</h1>
      <div className="acc">
        <nav className="side" aria-label="حساب من">
          {LINKS.map(([href, label]) => (
            <a key={href} href={href} aria-current={href === path ? "page" : undefined}>{label}</a>
          ))}
          <form action="/api/account/logout" method="post"><button className="link" style={{ padding: "10px 16px" }} type="submit">خروج</button></form>
        </nav>
        <div>{children}</div>
      </div>
    </div>
  );
}
