import { HeroArt } from "@/components/shop/Art";

export default function NotFound() {
  return (
    <section className="nf">
      <div className="nf-3d"><HeroArt name="arch" /></div>
      <div className="nf-tx">
        <span className="kick">404</span>
        <h1>این صفحه پیدا نشد</h1>
        <p>شاید جابه‌جا شده باشد؛ کالکشن همچنان منتظر شماست.</p>
        <a className="btn iv" href="/shop">دیدن کالکشن</a>
      </div>
    </section>
  );
}
