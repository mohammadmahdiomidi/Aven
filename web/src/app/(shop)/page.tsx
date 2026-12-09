import { getCategories, listProducts } from "@/lib/catalog";
import { getMediaMap, imageUrl, mediaUrl, srcSet } from "@/lib/media";
import { getSetting } from "@/lib/settings";
import { CatIcon, Icon } from "@/components/Icons";
import { Newsletter } from "@/components/shop/Client";
import { GiftArt, HeroArt } from "@/components/shop/Art";
import { Hero3DView } from "@/components/shop/Hero3D";
import { ProductGrid } from "@/components/shop/ProductCard";
import { Rail } from "@/components/shop/Rail";
import { featuredReviews } from "@/lib/reviews";

export const dynamic = "force-dynamic";

export default async function Home() {
  const [home, shop, store] = await Promise.all([getSetting("home"), getSetting("shop"), getSetting("store")]);
  const [cats, fresh, reviews] = await Promise.all([
    getCategories(),
    listProducts({ sort: "new", limit: home.newCount }),
    home.showReviews ? featuredReviews(3) : Promise.resolve([]),
  ]);
  const media = await getMediaMap([home.heroImageId, home.heroVideoId, home.giftImageId, home.storyImageId, ...home.instagramImages, ...cats.map((c) => c.bannerId)]);
  // کاشی‌های مناسبت: فقط مناسبت‌هایی که محصول دارند؛ عکس = اولین محصول همان مناسبت
  const occasions = home.showOccasions
    ? (
        await Promise.all(
          shop.occasions.map(async (o) => {
            const [first] = await listProducts({ occasion: o, limit: 1 });
            return first ? { name: o, image: first.image, imageSet: first.imageSet } : null;
          }),
        )
      ).filter((x): x is NonNullable<typeof x> => !!x)
    : [];
  const storyImg = home.storyImageId ? media.get(home.storyImageId) : undefined;
  const insta = home.instagramImages.map((id) => media.get(id)).filter((m): m is NonNullable<typeof m> => !!m).slice(0, 6);
  const igUrl = store.instagram ? `https://instagram.com/${store.instagram.replace(/^@/, "")}` : "";
  const heroImg = home.heroImageId ? media.get(home.heroImageId) : undefined;
  const heroVid = home.heroVideoId ? media.get(home.heroVideoId) : undefined;
  const giftImg = home.giftImageId ? media.get(home.giftImageId) : undefined;

  const editorial = home.heroArt === "editorial" && !heroVid && !heroImg;
  // تیتر دوتکه: خط اول/دوم؛ اگر تیتر یک‌خطی است از وسط کلمه‌ها نصف می‌شود
  const titleLines = home.heroTitle.split("\n").map((x) => x.trim()).filter(Boolean);
  const words = home.heroTitle.replace(/\s+/g, " ").trim().split(" ");
  const [line1, line2] = titleLines.length >= 2 ? [titleLines[0], titleLines.slice(1).join(" ")] : [words.slice(0, Math.ceil(words.length / 2)).join(" "), words.slice(Math.ceil(words.length / 2)).join(" ")];
  return (
    <>
      {editorial ? (
        <section className="hero-ed">
          <div className="he-bg" aria-hidden="true">Aven</div>
          <div className="he-3d">
            <Hero3DView kind="garment" garment={{ cycle: true }} caption>
              <HeroArt name="arch" />
            </Hero3DView>
          </div>
          <div className="w he-grid">
            <span className="he-k1">// {home.storyKicker || "Aven Collection"}</span>
            <span className="he-k2" dir="ltr">Haute · Limited · Handmade</span>
            <h1 className="he-h">
              <span className="l1">{line1}</span>
              {line2 && <span className="l2">{line2}</span>}
            </h1>
            {home.heroTagline && <span className="he-tag" dir="ltr">{home.heroTagline}</span>}
            <p className="he-txt">{home.heroText}</p>
            <div className="btns he-btns">
              {home.heroPrimary.label && <a className="btn iv" href={home.heroPrimary.href}>{home.heroPrimary.label}</a>}
              {home.heroSecondary.label && <a className="btn ghost-iv" href={home.heroSecondary.href}>{home.heroSecondary.label}</a>}
            </div>
            <a className="he-down" href="#after-hero" aria-label="ادامهٔ صفحه"><span /></a>
          </div>
        </section>
      ) : (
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
              home.heroArt === "3d" ? (
                <Hero3DView>
                  <HeroArt name="arch" />
                </Hero3DView>
              ) : (
                <HeroArt name={home.heroArt} />
              )
            )}
          </div>
        </div>
      </section>
      )}
      <span id="after-hero" />

      {home.showCategories && cats.length > 0 && (
        <section className="band">
          <div className="w cats">
            <a className="cat" href="/shop?sort=new">
              <i><CatIcon name="new" /></i>
              <span>جدیدترین‌ها</span>
            </a>
            {cats.map((c, i) => (
              <a key={c.id} className="cat" href={`/c/${c.slug}`}>
                {c.bannerId && media.get(c.bannerId) ? (
                  <i className="img"><img src={imageUrl(media.get(c.bannerId), 400)} alt="" loading="lazy" /></i>
                ) : (
                  <i className={i % 2 === 0 ? "dk" : ""}><CatIcon name={c.icon} /></i>
                )}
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
            {home.newStyle === "rail" ? <Rail items={fresh} /> : <ProductGrid items={fresh} />}
          </div>
        </section>
      )}

      {occasions.length > 0 && (
        <section className="band pt0">
          <div className="w">
            <div className="sh"><h2>{home.occasionsTitle}</h2></div>
            <ul className="occ">
              {occasions.map((o) => (
                <li key={o.name}>
                  <a href={`/shop?occ=${encodeURIComponent(o.name)}`}>
                    {o.image ? <img src={o.image} srcSet={o.imageSet || undefined} sizes="(max-width:700px) 50vw, 25vw" alt="" loading="lazy" /> : <span className="occ-art" aria-hidden="true" />}
                    <span className="occ-t">{o.name}<small>دیدن لباس‌ها</small></span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {home.storyEnabled && home.storyTitle && (
        <section className={`story${storyImg ? " has-img" : ""}`}>
          {storyImg ? <img src={imageUrl(storyImg, 2000)} srcSet={srcSet(storyImg)} sizes="100vw" alt="" loading="lazy" /> : <div className="story-art" aria-hidden="true"><HeroArt name="silk" /></div>}
          <div className="w story-tx">
            {home.storyKicker && <span className="kick">{home.storyKicker}</span>}
            <h2>{home.storyTitle}</h2>
            {home.storyText && <p>{home.storyText}</p>}
            {home.storyLink.label && <a className="btn ghost-iv" href={home.storyLink.href}>{home.storyLink.label}</a>}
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

      {reviews.length > 0 && (
        <section className="band">
          <div className="w">
            <div className="sh"><h2>{home.reviewsTitle}</h2></div>
            <ul className="rv-home">
              {reviews.map((r) => (
                <li key={r.id}>
                  {r.image && <img src={r.image} alt="" loading="lazy" />}
                  <span className="stars" aria-label={`${r.rating} از ۵`}>{"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}</span>
                  <blockquote>{r.text}</blockquote>
                  <p>— {r.name}، <a href={`/p/${r.slug}`}>{r.product}</a></p>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {insta.length > 0 && (
        <section className="band pt0">
          <div className="w">
            <div className="sh">
              <h2>{home.instagramTitle}</h2>
              {igUrl && <a href={igUrl} target="_blank" rel="noopener" dir="ltr">@{store.instagram.replace(/^@/, "")}</a>}
            </div>
            <ul className="ig">
              {insta.map((m) => (
                <li key={m.id}>
                  <a href={igUrl || "#"} target="_blank" rel="noopener" aria-label="اینستاگرام Aven"><img src={imageUrl(m, 600)} alt="" loading="lazy" /></a>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      <section className="news band" id="newsletter">
        <div className="w">
          <div>
            <h2>{home.newsletterTitle}</h2>
            <p>{home.newsletterText}</p>
            {home.newsletterGift && <p className="nl-gift">{home.newsletterGift}</p>}
          </div>
          <div><Newsletter /></div>
        </div>
      </section>
    </>
  );
}
