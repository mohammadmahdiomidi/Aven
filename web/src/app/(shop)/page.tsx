import { getCategories, listProducts } from "@/lib/catalog";
import { getMediaMap, imageUrl, mediaUrl } from "@/lib/media";
import { getSetting } from "@/lib/settings";
import { CatIcon, Icon } from "@/components/Icons";
import { Newsletter } from "@/components/shop/Client";
import { GiftArt, HeroArt } from "@/components/shop/Art";
import { ProductGrid } from "@/components/shop/ProductCard";

export const dynamic = "force-dynamic";

export default async function Home() {
  const home = await getSetting("home");
  const [cats, fresh, media] = await Promise.all([
    getCategories(),
    listProducts({ sort: "new", limit: home.newCount }),
    getMediaMap([home.heroImageId, home.heroVideoId, home.giftImageId]),
  ]);
  const heroImg = home.heroImageId ? media.get(home.heroImageId) : undefined;
  const heroVid = home.heroVideoId ? media.get(home.heroVideoId) : undefined;
  const giftImg = home.giftImageId ? media.get(home.giftImageId) : undefined;

  return (
    <>
      <section className="hero">
        <div className="w">
          <div className="tx">
            <h1>{home.heroTitle}</h1>
            {home.heroTagline && <span className="en" dir="ltr">{home.heroTagline}</span>}
            <p>{home.heroText}</p>
            <div className="btns">
              {home.heroPrimary.label && <a className="btn iv" href={home.heroPrimary.href}>{home.heroPrimary.label}</a>}
              {home.heroSecondary.label && <a className="btn ghost-iv" href={home.heroSecondary.href}>{home.heroSecondary.label}</a>}
            </div>
          </div>
          <div className="fig">
            {(heroVid || heroImg || home.heroArt === "form") && <div className="ribbon" aria-hidden="true" />}
            {heroVid ? (
              <video src={mediaUrl(heroVid.path)} poster={heroImg ? imageUrl(heroImg, 1200) : undefined} autoPlay muted loop playsInline aria-hidden="true" />
            ) : heroImg ? (
              <img src={imageUrl(heroImg, 1600)} alt="" fetchPriority="high" />
            ) : (
              <HeroArt name={home.heroArt} />
            )}
          </div>
        </div>
      </section>

      {home.showCategories && cats.length > 0 && (
        <section className="band">
          <div className="w cats">
            <a className="cat" href="/shop?sort=new">
              <i><CatIcon name="new" /></i>
              <span>جدیدترین‌ها</span>
            </a>
            {cats.map((c, i) => (
              <a key={c.id} className="cat" href={`/c/${c.slug}`}>
                <i className={i % 2 === 0 ? "dk" : ""}><CatIcon name={c.icon} /></i>
                <span>{c.name}</span>
              </a>
            ))}
            <a className="cat" href="/account/club">
              <i className={cats.length % 2 === 0 ? "dk" : ""}><CatIcon name="care" /></i>
              <span>باشگاه مشتریان</span>
            </a>
          </div>
        </section>
      )}

      {fresh.length > 0 && (
        <section className="band pt0">
          <div className="w">
            <div className="sh">
              <h2>{home.newTitle}</h2>
              <a href="/shop?sort=new">همهٔ جدیدها</a>
            </div>
            <ProductGrid items={fresh} />
          </div>
        </section>
      )}

      <section className="edit">
        <div className="fig">{giftImg ? <img src={imageUrl(giftImg, 1600)} alt="" loading="lazy" /> : <GiftArt />}</div>
        <div className="tx">
          <h2>{home.giftTitle}</h2>
          <p>{home.giftText}</p>
          <div className="btns"><a className="btn lt" href="/shop">شروع خرید</a></div>
        </div>
      </section>

      {home.services.length > 0 && (
        <section className="band">
          <div className="w svc">
            {home.services.map((s) => (
              <div key={s.title}>
                <Icon name={s.icon} />
                <b>{s.title}</b>
                <p>{s.text}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="news band" id="newsletter">
        <div className="w">
          <div>
            <h2>{home.newsletterTitle}</h2>
            <p>{home.newsletterText}</p>
          </div>
          <div><Newsletter /></div>
        </div>
      </section>
    </>
  );
}
