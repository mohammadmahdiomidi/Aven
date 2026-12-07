/** آیکون‌های ارتباط (اینستاگرام، تلگرام، ایمیل) — فقط آن‌هایی که در پنل پر شده‌اند. */
import { Icon } from "@/components/Icons";

type Store = { instagram: string; telegram: string; email: string };

export function socialLinks(s: Store) {
  const clean = (v: string) => v.trim().replace(/^@/, "").replace(/^https?:\/\/(www\.)?(instagram\.com|t\.me)\//, "").replace(/\/$/, "");
  return [
    s.instagram && { key: "instagram", label: "اینستاگرام", value: `@${clean(s.instagram)}`, href: `https://instagram.com/${clean(s.instagram)}` },
    s.telegram && { key: "telegram", label: "تلگرام", value: `@${clean(s.telegram)}`, href: `https://t.me/${clean(s.telegram)}` },
    s.email && { key: "mail", label: "ایمیل", value: s.email.trim(), href: `mailto:${s.email.trim()}` },
  ].filter(Boolean) as { key: string; label: string; value: string; href: string }[];
}

/** فقط آیکون (پابرگ)؛ نام شبکه برای صفحه‌خوان و راهنمای نشانگر. */
export function SocialIcons({ store }: { store: Store }) {
  const l = socialLinks(store);
  if (!l.length) return null;
  return (
    <div className="social">
      {l.map((x) => (
        <a key={x.key} href={x.href} target={x.key === "mail" ? undefined : "_blank"} rel="noopener" aria-label={`${x.label}: ${x.value}`} title={`${x.label} — ${x.value}`}>
          <Icon name={x.key} />
        </a>
      ))}
    </div>
  );
}

/** آیکون + نشانی (صفحهٔ تماس با ما). */
export function SocialList({ store }: { store: Store }) {
  return (
    <ul className="social-list">
      {socialLinks(store).map((x) => (
        <li key={x.key}>
          <a href={x.href} target={x.key === "mail" ? undefined : "_blank"} rel="noopener">
            <span className="ic"><Icon name={x.key} /></span>
            <span><b>{x.label}</b><span className="ltr">{x.value}</span></span>
          </a>
        </li>
      ))}
    </ul>
  );
}
