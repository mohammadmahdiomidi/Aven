import "@/styles/shop.css";
import { getAdmin } from "@/lib/auth";
import { getSetting } from "@/lib/settings";
import { Icon, Logo } from "@/components/Icons";
import { CartButton, CartDrawer, Countdown, Motion, SearchToggle, Track } from "@/components/shop/Client";
import { and, eq, gt, isNotNull } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { StoreProvider } from "@/components/shop/Store";
import { JsonLd } from "@/components/JsonLd";

export default async function ShopLayout({ children }: { children: React.ReactNode }) {
  const [store, ann, menu, shop] = await Promise.all([getSetting("store"), getSetting("announcement"), getSetting("menu"), getSetting("shop")]);
  if (store.comingSoon && !(await getAdmin())) return <ComingSoon />;
  const site = (process.env.SITE_URL || "").replace(/\/$/, "");
  const db = await getDb();
  const cd = (
    await db.query.promotions.findMany({
      where: and(eq(schema.promotions.isActive, true), eq(schema.promotions.countdown, true), isNotNull(schema.promotions.endsAt), gt(schema.promotions.endsAt, new Date())),
    })
  ).find((p) => !p.startsAt || p.startsAt.getTime() <= Date.now());
  return (
    <StoreProvider freeShippingOver={shop.freeShippingOver}>
      <a className="skip" href="#main">رفتن به محتوا</a>
      {ann.enabled && ann.text && <div className="ann">{ann.text}</div>}
      {cd && <Countdown name={cd.name} endsAt={cd.endsAt!.toISOString()} />}
      <header className="hd">
        <div className="w hd-in" style={{ position: "relative" }}>
          <nav aria-label="منوی اصلی">
            <ul className="menu">
              {menu.header.map((m) => (
                <li key={m.href + m.label}><a href={m.href}>{m.label}</a></li>
              ))}
            </ul>
          </nav>
          <Logo />
          <div className="tools">
            <SearchToggle />
            <a className="ib" href="/account" aria-label="حساب کاربری"><Icon name="user" /></a>
            <CartButton />
          </div>
        </div>
        <nav className="mrow" aria-label="دسته‌ها">
          {menu.header.map((m) => (
            <a key={m.href + m.label} href={m.href}>{m.label}</a>
          ))}
        </nav>
      </header>
      <main id="main">{children}</main>
      <footer className="foot band">
        <div className="w cols">
          <div>
            <Logo />
            <p className="en" dir="ltr">{store.footerTagline}</p>
          </div>
          <div>
            <h4>فروشگاه</h4>
            <ul>{menu.footerShop.map((m) => <li key={m.href + m.label}><a href={m.href}>{m.label}</a></li>)}</ul>
          </div>
          <div>
            <h4>راهنما</h4>
            <ul>{menu.footerHelp.map((m) => <li key={m.href + m.label}><a href={m.href}>{m.label}</a></li>)}</ul>
          </div>
          <div>
            <h4>ارتباط</h4>
            <ul>
              {store.instagram && <li><a className="ltr" href={`https://instagram.com/${store.instagram}`} rel="noopener">@{store.instagram}</a></li>}
              {store.phone && <li><a className="ltr" href={`tel:${store.phone.replace(/[^0-9+]/g, "")}`}>{store.phone}</a></li>}
              {store.email && <li><a className="ltr" href={`mailto:${store.email}`}>{store.email}</a></li>}
              {store.hours && <li>{store.hours}</li>}
              {store.address && <li style={{ whiteSpace: "pre-line" }}>{store.address}</li>}
            </ul>
          </div>
        </div>
        <div className="w fine">
          <span>© {new Intl.DateTimeFormat("fa-IR-u-ca-persian", { year: "numeric" }).format(new Date())} Aven Collection</span>
          {/* کد نماد اینماد/ساماندهی: فقط «مالک» در پنل > تنظیمات > فروشگاه وارد می‌کند */}
          {store.trustHtml && <div className="trust" dangerouslySetInnerHTML={{ __html: store.trustHtml }} />}
        </div>
      </footer>
      {store.consultUrl && (
        <a className="consult" href={store.consultUrl} target="_blank" rel="noopener" aria-label="مشاورهٔ سایز و استایل">
          <Icon name="chat" />
          <span>مشاوره</span>
        </a>
      )}
      <CartDrawer />
      <Motion />
      <Track />
      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "ClothingStore",
            name: store.name,
            url: site,
            logo: `${site}/favicon.svg`,
            ...(store.phone ? { telephone: store.phone } : {}),
            ...(store.email ? { email: store.email } : {}),
            ...(store.address ? { address: store.address } : {}),
            ...(store.instagram ? { sameAs: [`https://instagram.com/${store.instagram}`] } : {}),
          },
          {
            "@context": "https://schema.org",
            "@type": "WebSite",
            name: store.name,
            url: site,
            potentialAction: { "@type": "SearchAction", target: `${site}/shop?q={search_term_string}`, "query-input": "required name=search_term_string" },
          },
        ]}
      />
    </StoreProvider>
  );
}

function ComingSoon() {
  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", textAlign: "center", padding: 24 }}>
      <div>
        <Logo href={null} />
        <p className="en" style={{ color: "var(--an)", fontSize: 22, marginTop: 24 }} dir="ltr">Sewn with love, worn with confidence.</p>
        <p className="muted">به‌زودی</p>
      </div>
    </main>
  );
}
