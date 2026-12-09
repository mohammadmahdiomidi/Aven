/**
 * محصولات نمونهٔ Aven (پنل › محصولات › «افزودن محصولات نمونه»): شش قطعهٔ دوخت با همهٔ جزئیات،
 * عکس‌های رندر سه‌بعدی (public/samples) و نمای سه‌بعدی. هر وقت عکس واقعی آمد، عکس‌ها را عوض یا محصول را حذف کنید.
 */
import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import { eq } from "drizzle-orm";
import { getDb, schema } from "./db";
import { saveUpload } from "./media";
import { getSetting } from "./settings";

type C = { name: string; slug: string; hex: string };
const COLORS: Record<string, C> = {
  cream: { name: "کرم تویید", slug: "cream-tweed", hex: "#CFC2AA" },
  black: { name: "مشکی", slug: "black", hex: "#121110" },
  wine: { name: "زرشکی", slug: "wine", hex: "#5A1622" },
  navy: { name: "سرمه‌ای", slug: "navy", hex: "#161B36" },
  ivory: { name: "شیری", slug: "ivory", hex: "#E9E1D2" },
  pink: { name: "صورتی پودری", slug: "powder-pink", hex: "#DE9CA8" },
};

const SIZES = ["XS", "S", "M", "L", "XL"];
const measure = (bust: number, waist: number, length: number, shoulder: number, sleeve?: number) =>
  SIZES.map((size, i) => ({ size, bust: bust + i * 4, waist: waist + i * 4, length: length + i, shoulder: shoulder + i, ...(sleeve ? { sleeve: sleeve + i } : {}) }));

const CARE = "خشک‌شویی توصیه می‌شود\nبا اتوی ملایم از پشت پارچه\nروی چوب‌لباسی شانه‌پهن نگه دارید\nدکمه‌ها را هنگام شست‌وشو با فویل بپوشانید";

export const SAMPLES = [
  {
    slug: "sadaf-tweed-vest",
    photo: "sadaf",
    img: "sadaf",
    name: "جلیقهٔ تویید «صدف»",
    price: 6_900_000,
    compareAt: null as number | null,
    colors: ["cream", "black"],
    look3d: "vest:tweed",
    fabric: "تویید پنبه‌ای",
    fit: "جذب در کمر، دامن پپلوم با چاک جلو",
    edition: 30,
    occasions: ["روزمرهٔ شیک", "شام رسمی"],
    short: "جلیقهٔ بی‌آستین تویید با دکمه‌های طلایی صدف و ستارهٔ دریایی؛ با شلوار گشاد یا دامن بلند.",
    desc: "<p>جلیقهٔ کوتاه دوخت با برش‌های کمر که اندام را باریک نشان می‌دهد و دامن پپلوم با چاک جلو. چهار دکمهٔ فلزی طلایی به شکل صدف و ستارهٔ دریایی، آستر کامل ساتن و یقهٔ گرد.</p><p>پیشنهاد ست: شلوار پاچه‌گشاد شیری یا دامن بلند ساتن.</p>",
    m: measure(82, 64, 56, 34),
  },
  {
    slug: "yaghoot-peplum-tweed",
    photo: "yaghoot",
    img: "", // رندر سه‌بعدی رنگ را دقیق نشان نمی‌داد؛ نمای سه‌بعدی در زبانهٔ «سه‌بعدی» هست
    name: "کت پپلوم تویید «یاقوت»",
    price: 9_400_000,
    compareAt: null,
    colors: ["wine", "black"],
    look3d: "peplum:tweed",
    fabric: "تویید پشمی با رگهٔ طلایی",
    fit: "یقهٔ ایستاده، آستین پفی، کمربند هم‌جنس",
    edition: 20,
    occasions: ["شب‌نشینی", "شام رسمی"],
    short: "کت پپلوم زرشکی با آستین پفی کوتاه، یقهٔ ایستاده و کمربند.",
    desc: "<p>تویید زرشکی با رگه‌های ریز طلایی؛ سرشانهٔ پفی، دکمه‌های روکش‌دار از همان پارچه و کمربند با سگک هم‌جنس. دامن پپلوم کمر را دقیق نشان می‌دهد.</p><p>با جین سرمه‌ای راسته یا شلوار مشکی پارچه‌ای.</p>",
    m: measure(84, 66, 58, 35),
  },
  {
    slug: "setareh-sequin-tweed-jacket",
    photo: "setareh",
    img: "setareh",
    name: "کت تویید پولکی «ستاره»",
    price: 12_800_000,
    compareAt: null,
    colors: ["navy"],
    look3d: "jacket:sequin",
    fabric: "تویید پولکی",
    fit: "خوش‌فرم با کمربند، یقهٔ گرد بی‌یقه",
    edition: 15,
    occasions: ["مهمانی و عروسی", "شب‌نشینی"],
    short: "کت تویید سرمه‌ای با پولک‌های ریز، دکمه‌های طلایی و کمربند.",
    desc: "<p>تویید سرمه‌ای با پولک‌های ریز شیری و طلایی که زیر نور می‌درخشد. یقهٔ گرد، دو درِ جیب، دکمه‌های طلایی و کمربند گره‌ای برای فرم دادن به کمر.</p>",
    m: measure(86, 70, 60, 37, 58),
  },
  {
    slug: "shab-crepe-peplum",
    photo: "shab",
    img: "shab",
    name: "کت پپلوم کرپ «شب»",
    price: 8_600_000,
    compareAt: 9_900_000,
    colors: ["black", "ivory"],
    look3d: "peplum:crepe",
    fabric: "کرپ ضخیم",
    fit: "جذب، دکمه‌های روکش‌دار، پپلوم با چاک",
    edition: null as number | null,
    occasions: ["شام رسمی", "روزمرهٔ شیک"],
    short: "کت کوتاه کرپ با ردیف دکمه‌های روکش‌دار، یقهٔ ایستاده و پپلوم.",
    desc: "<p>کرپ ضخیم و خوش‌افت با ردیف بلند دکمه‌های روکش‌دار، سرشانهٔ کمی پف و پپلوم با چاک جلو. کلاسیک و همیشگی.</p><p>با دامن ساتن شیری یا شلوار پاچه‌گشاد.</p>",
    m: measure(82, 64, 60, 35),
  },
  {
    slug: "roz-crepe-vest",
    photo: "roz",
    img: "roz",
    name: "جلیقهٔ کرپ «رز»",
    price: 5_900_000,
    compareAt: null,
    colors: ["pink", "ivory"],
    look3d: "vest:crepe",
    fabric: "کرپ سبک",
    fit: "بلند تا زیر باسن، چاک جلو",
    edition: 40,
    occasions: ["روزمرهٔ شیک"],
    short: "جلیقهٔ بلند صورتی پودری با دکمه‌های هم‌رنگ؛ سبک و تابستانی.",
    desc: "<p>کرپ سبک صورتی پودری، برش‌های کمر، دو درِ جیب و چاک جلو. دکمه‌های هم‌رنگ و آستر نخی برای روزهای گرم. با شلوار کتان شیری و کیف بافت.</p>",
    m: measure(82, 66, 62, 34),
  },
  {
    slug: "mahtab-tweed-jacket",
    photo: "",
    img: "mahtab",
    name: "کت تویید «مهتاب»",
    price: 11_500_000,
    compareAt: null,
    colors: ["cream", "wine"],
    look3d: "jacket:tweed",
    fabric: "تویید پنبه‌ای کرم",
    fit: "راسته با کمربند، آستین بلند",
    edition: 25,
    occasions: ["روزمرهٔ شیک", "شام رسمی"],
    short: "کت تویید کرم با چهار دکمهٔ طلایی، درِ جیب و کمربند.",
    desc: "<p>تویید کرم با رگه‌های قهوه‌ای و طلایی، یقهٔ گرد، دو درِ جیب سینه و کمربند. با شلوار مشکی یا جین روشن.</p>",
    m: measure(86, 70, 58, 37, 58),
  },
  {
    slug: "negar-black-jacket",
    photo: "shab-gold",
    img: "",
    name: "کت کوتاه «نگار»",
    price: 8_900_000,
    compareAt: null,
    colors: ["black"],
    look3d: "peplum:crepe",
    fabric: "کرپ ضخیم مشکی",
    fit: "جذب با پپلوم کوتاه، آستین کوتاه، یقهٔ گرد",
    edition: 25,
    occasions: ["روزمرهٔ شیک", "شام رسمی"],
    short: "کت کوتاه مشکی با دکمه‌های طلایی جواهری و درِ جیب؛ با دامن بلند شیری.",
    desc: "<p>کرپ ضخیم مشکی، یقهٔ گرد، آستین کوتاه و پپلوم کوتاه با دو درِ جیب. پنج دکمهٔ طلایی جواهری که ساده‌ترین ست را هم خاص می‌کنند.</p><p>پیشنهاد ست: دامن بلند کلوش شیری و کیف دستی مشکی.</p>",
    m: measure(82, 64, 54, 35),
  },
];

async function upload(file: string, alt: string) {
  const dir = path.join(/*turbopackIgnore: true*/ process.cwd(), "public", "samples");
  const buf = await fs.readFile(path.join(dir, file));
  return (await saveUpload(new File([buf], file, { type: "image/webp" }), alt)).id;
}

export async function addSampleProducts() {
  const db = await getDb();
  const shop = await getSetting("shop");
  // دستهٔ «کت و جلیقه»
  let cat = await db.query.categories.findFirst({ where: eq(schema.categories.slug, "tailoring") });
  if (!cat) [cat] = await db.insert(schema.categories).values({ slug: "tailoring", name: "کت و جلیقه", icon: "party", sort: 1, description: "دوخت‌های خوش‌فرم با دکمه‌های طلایی" }).returning();
  // رنگ‌ها
  const colorId: Record<string, number> = {};
  for (const [k, c] of Object.entries(COLORS)) {
    let row = await db.query.colors.findFirst({ where: eq(schema.colors.slug, c.slug) });
    if (!row) [row] = await db.insert(schema.colors).values({ slug: c.slug, name: c.name, hex: c.hex }).returning();
    colorId[k] = row.id;
  }
  let added = 0;
  for (const s of SAMPLES) {
    const existing = await db.query.products.findFirst({ where: eq(schema.products.slug, s.slug) });
    if (existing) {
      // نسخه‌های قبل عکس واقعی نداشتند: عکس واقعی اول گالری می‌آید
      if (s.photo) {
        const first = existing.images[0] ? await db.query.media.findFirst({ where: eq(schema.media.id, existing.images[0]) }) : undefined;
        if (!first?.originalName.startsWith("photo-")) {
          const id = await upload(`photo-${s.photo}.webp`, s.name);
          await db.update(schema.products).set({ images: [id, ...existing.images], updatedAt: new Date() }).where(eq(schema.products.id, existing.id));
        }
      }
      continue;
    }
    const images: number[] = [];
    if (s.photo) images.push(await upload(`photo-${s.photo}.webp`, s.name));
    for (const n of s.img ? [1, 2, 3, 4, 5] : []) {
      try {
        images.push(await upload(`${s.img}-${n}.webp`, s.name));
      } catch {
        /* عکس پنجم (رنگ دوم) همیشه نیست */
      }
    }
    const [p] = await db
      .insert(schema.products)
      .values({
        slug: s.slug,
        name: s.name,
        categoryId: cat.id,
        status: "active",
        price: s.price,
        compareAtPrice: s.compareAt,
        shortDescription: s.short,
        description: s.desc,
        care: CARE,
        isNew: true,
        hasSizes: true,
        images,
        fabric: s.fabric,
        fit: s.fit,
        edition: s.edition,
        occasions: s.occasions.filter((o) => shop.occasions.includes(o)),
        look3d: s.look3d,
        measurements: s.m,
        seoTitle: `${s.name} — Aven Collection`,
        seoDescription: s.short,
      })
      .returning();
    const vals = s.colors.flatMap((ck, ci) =>
      SIZES.map((size, si) => ({ productId: p.id, size, colorId: colorId[ck], sku: `${(s.img || s.photo).toUpperCase()}-${ck.slice(0, 3).toUpperCase()}-${size}`, stock: si === 0 || si === 4 ? 1 : ci === 0 ? 4 : 2, isActive: true })),
    );
    await db.insert(schema.variants).values(vals);
    added++;
  }
  // صفحهٔ اول: عکس داستان کالکشن و ردیف اینستاگرام (فقط اگر خالی‌اند)
  const home = await getSetting("home");
  if (!home.storyImageId || !home.instagramImages.length) {
    const { saveSetting } = await import("./settings");
    const looks = ["setareh", "yaghoot", "shab-gold", "roz", "shab", "sadaf"];
    const next = { ...home };
    if (!home.storyImageId) next.storyImageId = await upload("look-setareh.webp", "کالکشن Aven");
    if (!home.instagramImages.length) {
      next.instagramImages = [];
      for (const l of looks) next.instagramImages.push(await upload(`look-${l}.webp`, "Aven"));
    }
    await saveSetting("home", next);
  }
  // «تکمیل استایل»: هر قطعه با دو قطعهٔ دیگر
  const all = await db.query.products.findMany({ where: (pr, { inArray }) => inArray(pr.slug, SAMPLES.map((x) => x.slug)) });
  for (const [i, p] of all.entries()) {
    const rel = [all[(i + 1) % all.length], all[(i + 2) % all.length]].filter((x) => x && x.id !== p.id).map((x) => x.id);
    await db.update(schema.products).set({ related: rel }).where(eq(schema.products.id, p.id));
  }
  return added;
}
