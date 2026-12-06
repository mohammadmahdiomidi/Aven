"use client";
import { usePathname } from "next/navigation";

export function Nav({ groups }: { groups: { title: string; items: [string, string][] }[] }) {
  const path = usePathname();
  const active = (href: string) => (href === "/admin" ? path === "/admin" : path === href || path.startsWith(href + "/"));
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
