/** پیام «ذخیره شد» / خطا از پارامتر نشانی (?ok=… یا ?err=…). */
export function Flash({ sp }: { sp: { ok?: string; err?: string } }) {
  if (sp.err) return <div className="msg err">{sp.err}</div>;
  if (sp.ok) return <div className="msg ok">{sp.ok === "1" ? "ذخیره شد." : sp.ok}</div>;
  return null;
}

export type SP = Promise<Record<string, string | undefined>>;

/** صفحه‌بندی ساده */
export function Pager({ page, more, base }: { page: number; more: boolean; base: string }) {
  if (page <= 1 && !more) return null;
  const u = (p: number) => `${base}${base.includes("?") ? "&" : "?"}page=${p}`;
  return (
    <div className="row" style={{ justifyContent: "center", marginTop: 12 }}>
      {page > 1 && <a className="btn lt sm" href={u(page - 1)}>قبلی</a>}
      <span className="note">صفحهٔ {page.toLocaleString("fa-IR")}</span>
      {more && <a className="btn lt sm" href={u(page + 1)}>بعدی</a>}
    </div>
  );
}

