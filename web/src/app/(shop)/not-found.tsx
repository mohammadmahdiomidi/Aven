export default function NotFound() {
  return (
    <div className="w band" style={{ textAlign: "center", paddingBlock: 120 }}>
      <h1>این صفحه پیدا نشد</h1>
      <p className="muted">شاید جابه‌جا شده باشد. از کالکشن دیدن کنید.</p>
      <a className="btn" href="/shop">دیدن کالکشن</a>
    </div>
  );
}
