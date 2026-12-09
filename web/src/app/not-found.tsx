/** ۴۰۴ برای نشانی‌هایی که به هیچ مسیری نمی‌خورند: همان طاق سه‌بعدی، بدون سربرگ فروشگاه. */
import "@/styles/shop.css";
import { Logo } from "@/components/Icons";
import { HeroArt } from "@/components/shop/Art";
import { Hero3DView } from "@/components/shop/Hero3D";

export default function NotFound() {
  return (
    <section className="nf nf-root">
      <div className="nf-3d"><Hero3DView><HeroArt name="arch" /></Hero3DView></div>
      <div className="nf-tx">
        <div className="nf-logo"><Logo /></div>
        <span className="kick">404</span>
        <h1>این صفحه پیدا نشد</h1>
        <p>شاید جابه‌جا شده باشد؛ کالکشن همچنان منتظر شماست.</p>
        <a className="btn iv" href="/shop">دیدن کالکشن</a>
      </div>
    </section>
  );
}
