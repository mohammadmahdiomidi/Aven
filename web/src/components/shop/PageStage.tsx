/** سربرگ ساده و مینیمال صفحه‌ها: بالانویس کوچک، عنوان، توضیح کوتاه. */
export function PageStage({ title, kicker = "", sub, children }: { title: string; kicker?: string; sub?: string; children?: React.ReactNode }) {
  return (
    <header className="w pstage">
      {kicker && <span className="kick">{kicker}</span>}
      <h1 className="page-title">{title}</h1>
      {sub && <p>{sub}</p>}
      {children}
    </header>
  );
}
