"use client";
import { usePathname } from "next/navigation";

export function Nav({ groups }: { groups: { title: string; items: [string, string][] }[] }) {
  const path = usePathname();
  // فقط دقیق‌ترین پیوند فعال شود (مثلاً «ثبت سفارش دستی» نه «سفارش‌ها»)
  const all = groups.flatMap((g) => g.items.map(([h]) => h));
  const best = all.filter((h) => (h === "/admin" ? path === "/admin" : path === h || path.startsWith(h + "/"))).sort((a, b) => b.length - a.length)[0];
  const active = (href: string) => href === best;
  return (
    <>
      {groups.map((g) => (
        <div key={g.title}>
          <h6>{g.title}</h6>
          {g.items.map(([href, label]) => (
            <a key={href} className="n" href={href} aria-current={active(href) ? "page" : undefined}>{label}</a>
          ))}
        </div>
      ))}
    </>
  );
}
