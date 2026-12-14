import "@/styles/shop.css";
import "@/styles/boutique.css";
import { ShopMenu } from "@/components/shop/Boutique";
import { policies } from "@/lib/policies";
import { getAdmin } from "@/lib/auth";
import { getActiveCountdown } from "@/lib/promo-cache";
import { getSetting } from "@/lib/settings";
import { Icon, Logo } from "@/components/Icons";
import { Newsletter, CartButton, CartDrawer, Countdown, HelpButton, Motion, SearchToggle, Track } from "@/components/shop/Client";
import { StoreProvider } from "@/components/shop/Store";
import { JsonLd } from "@/components/JsonLd";
import { SocialIcons, socialLinks } from "@/components/shop/Social";
import { HeroArt } from "@/components/shop/Art";

export default async function ShopLayout({ children }: { children: React.ReactNode }) {
  const [store, ann, menu, shop, cd] = await Promise.all([
    getSetting("store"),
    getSetting("announcement"),
    getSetting("menu"),
    getSetting("shop"),
    getActiveCountdown(),
  ]);
  if (store.comingSoon && !(await getAdmin())) return <ComingSoon />;
  const { published, missing } = await policies();
  const help = menu.footerHelp.filter(m => !missing.some(r => r.href === m.href));
  help.push(...published.filter(r => !help.some(m => m.href === r.href)));
  const site = (process.env.SITE_URL || "").replace(/\/$/, "");
  return (
    <StoreProvider freeShippingOver={shop.freeShippingOver}>
      <a className="skip" href="#main">رفتن به محتوا</a>
      {ann.enabled && ann.text && <div className="ann">{ann.text}</div>}
      {cd && <Countdown name={cd.name} endsAt={cd.endsAt} />}
      <header className="hd">
        <div className="w hd-in" style={{ position: "relative" }}>
          <ShopMenu links={menu.header}/>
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
            <a className="ib ib-acc" href="/account" aria-label="حساب کاربری"><Icon name="user" /></a>
            <CartButton />
          </div>
        </div>
        <nav className="mrow" aria-label="دسته‌ها">
          {menu.header.map((m) => (
            <a key={m.href + m.label} href={m.href}>{m.label}</a>
          ))}
          <a href="/account">حساب من</a>
        </nav>
      </header>
      <main id="main">{children}</main>
      <HelpButton href={store.telegram ? `https://t.me/${store.telegram.replace(/^@/, "")}` : store.instagram ? `https://ig.me/m/${store.instagram.replace(/^@/, "")}` : ""} />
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
            <ul>{help.map((m) => <li key={m.href + m.label}><a href={m.href}>{m.label}</a></li>)}</ul>
          </div>
          <div>
            <h4>ارتباط</h4>
            <SocialIcons store={store} />
            {store.hours && <p className="hours">{store.hours}</p>}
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
      <Motion level={store.motion} />
      <Track />
      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "ClothingStore",
            name: store.name,
            url: site,
            logo: `${site}/favicon.svg`,

            ...(store.email ? { email: store.email } : {}),
            ...(store.address ? { address: store.address } : {}),
            ...(store.instagram || store.telegram ? { sameAs: socialLinks(store).filter((x) => x.key !== "mail").map((x) => x.href) } : {}),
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
    <main className="soon">
      <div className="soon-3d"><HeroArt name="arch" /></div>
      <div className="soon-tx">
        <p className="en" dir="ltr">Sewn with love, worn with confidence.</p>
        <p className="soon-s">به‌زودی</p>
        <div className="news soon-news">
          <p>برای دریافت خبر رونمایی و دعوت‌نامهٔ کالکشن آون، با شمارهٔ موبایل یا ایمیل عضو شوید.</p>
          <Newsletter/>
        </div>
      </div>
    </main>
  );
}
