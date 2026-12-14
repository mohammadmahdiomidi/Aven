/** آیکون‌های خطی به سبک کاورهای هایلایت برند. */
const P: Record<string, string> = {
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4.5 4.3-6.5 8-6.5s7 2 8 6.5"/>',
  bag: '<path d="M5 8h14l-1.2 13H6.2z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  heart: '<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/>',
  truck: '<path d="M2 7h13v9H2zM15 10h3l3 3v3h-6"/><circle cx="6" cy="18" r="2"/><circle cx="18" cy="18" r="2"/>',
  return: '<path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4h4"/>',
  ruler: '<path d="M3 17 17 3l4 4L7 21z"/><path d="M7 13l2 2M10 10l2 2M13 7l2 2"/>',
  card: '<rect x="2.5" y="5.5" width="19" height="13" rx="1.5"/><path d="M2.5 9.5h19M6 15h4"/>',
  gift: '<path d="M4 11h16v10H4zM3 7h18v4H3zM12 7v14M12 7c-3-4-7-3-6 0M12 7c3-4 7-3 6 0"/>',
  chat: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9.5h8M8 12.5h5"/>',
  instagram: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4.2"/><circle cx="17.4" cy="6.6" r=".6" fill="currentColor"/>',
  telegram: '<path d="M21 4 2.8 11.2c-.9.4-.9 1.1 0 1.4l4.6 1.4 1.8 5.4c.2.6.9.8 1.4.4l2.6-2.1 4.6 3.4c.6.4 1.3.1 1.5-.6L22 5.2c.2-.9-.4-1.4-1-1.2z"/><path d="m7.4 14 10-6.3-7.6 7.6"/>',
  mail: '<rect x="2.5" y="5" width="19" height="14" rx="1.5"/><path d="m3 6 9 7 9-7"/>',
};
const C: Record<string, string> = {
  new: '<path d="M50 14l10 25 27 2-21 17 7 26-23-14-23 14 7-26-21-17 27-2z"/>',
  party: '<path d="M38 14h24l-8 26 22 50H24l22-50z"/>',
  daily: '<path d="M36 16l-24 18 10 20 12-6v44h32V48l12 6 10-20-24-18c0 8-6 14-14 14s-14-6-14-14z"/>',
  acc: '<path d="M24 40h52l-4 50H28z"/><path d="M38 40V32a12 12 0 0 1 24 0v8"/>',
  care: '<path d="M50 88S16 66 16 40a16 16 0 0 1 34-6 16 16 0 0 1 34 6c0 26-34 48-34 48z"/>',
};
export function Icon({ name }: { name: string }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" dangerouslySetInnerHTML={{ __html: P[name] ?? "" }} />;
}
export function CatIcon({ name }: { name: string }) {
  return <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false" dangerouslySetInnerHTML={{ __html: C[name] ?? C.party }} />;
}
export const CAT_ICONS = Object.keys(C);
export function Logo({ href = "/" }: { href?: string | null }) {
  const inner = (
    <>
      <span className="lg">Aven</span>{" "}
      <span className="lc">COLLECTION</span>
    </>
  );
  return href ? (
    <a className="logo" href={href} aria-label="Aven COLLECTION، صفحهٔ اول" dir="ltr">
      {inner}
    </a>
  ) : (
    <span className="logo">{inner}</span>
  );
}
