/** فقط پس از seed عادی در دیتابیس محلی خالی. همهٔ قیمت‌ها و مشخصات تمرینی‌اند. */
import { connect } from "./_db.mjs";
import { copyFile, mkdir, stat } from "node:fs/promises";
import path from "node:path";
if (!process.env.DATABASE_URL?.startsWith("pglite:") || !process.env.UPLOAD_DIR || process.env.AVEN_PREVIEW !== "1") {
  throw new Error("Use AVEN_PREVIEW=1, a dedicated PGlite database and UPLOAD_DIR");
}
const db = await connect();
const q = db.q;
const entries = [
  ["shab","کت مشکی شب","party","black","کرپ","نیمه‌جذب","شام رسمی",6850000],
  ["sadaf","جلیقهٔ صدف","daily","ivory","بوکله","راسته","روزمرهٔ شیک",4900000],
  ["yaghoot","بلوز یاقوت","party","burgundy","بافت برجسته","کمر‌دار","شب‌نشینی",5650000],
  ["roz","جلیقهٔ رز","daily","rose","کتان","راسته","روزمرهٔ شیک",4500000],
  ["shab-gold","کت دکمه‌طلایی","party","black","کرپ","کمر‌دار","مهمانی و عروسی",7450000],
  ["setareh","کت ستاره","party","navy","بافت براق","آزاد","شب‌نشینی",7950000],
];
try {
  for (const table of ["products", "settings", "orders", "media", "customers"]) {
    if ((await q(`select 1 from ${table} limit 1`)).length) throw new Error("Use a fresh seed");
  }
  if (!(await q("select id from categories where slug='party'")).length) throw new Error("Run seed first");
  await mkdir(path.join(process.env.UPLOAD_DIR,"preview"), {recursive:true});
  await q("insert into colors (slug, name, hex) values ('rose','صورتی','#cf9390')");
  await q("update categories set is_active=false where slug='acc'");
  const photos = {};
  for (const [slug, name, category, color, fabric, fit, occasion, price] of entries) {
    const ids = [];
    for (const kind of ["look","photo"]) {
      const file = kind + "-" + slug + ".webp";
      const src = path.resolve("public/samples", file);
      const dest = "preview/" + file;
      await copyFile(src, path.join(process.env.UPLOAD_DIR,dest));
      const [m] = await q("insert into media (kind,path,original_name,mime,size,alt) values ('image',$1,$2,'image/webp',$3,$4) returning id",[dest,file,(await stat(src)).size,name]);
      ids.push(m.id);
    }
    photos[slug] = ids[0];
    const measures = ["S","M","L"].map((size,i) => ({size, bust:92+i*5,waist:76+i*5,length:57+i*2,shoulder:36+i}));
    const [p] = await q(`insert into products(slug,name,category_id,price,status,images,measurements,occasions,fabric,fit,short_description,care)
      values ($1,$2,(select id from categories where slug=$3),$4,'active',$5,$6,$7,$8,$9,$10,$11) returning id`,
      [slug,name,category,price,JSON.stringify(ids),JSON.stringify(measures),JSON.stringify([occasion]),fabric,fit,"مدل آزمایشی برای بررسی خرید، قیمت و اندازه‌ها نمونه هستند.","دستور شست‌وشو را روی برچسب لباس بررسی کنید."]);
    for (const size of ["S","M","L"]) await q("insert into variants(product_id,color_id,size,stock) values ($1,(select id from colors where slug=$2),$3,4)",[p.id,color,size]);
  }
  const header = [["همهٔ محصولات","/shop"],["مجلسی","/c/party"],["روزمره","/c/daily"],["انتخاب استایل","/stylist"]].map(([label,href])=>({label,href}));
  const settings = {
    announcement:{enabled:true,text:"پیش‌نمایش اختصاصی آون · خرید و پرداخت آزمایشی"},
    store:{comingSoon:false,telegram:"",instagram:""}, payment:{gateway:"test"},
    menu:{header,footerShop:header},
    home:{heroImageId:photos.shab,heroKicker:"THE WINTER EDIT", heroTitle:"ظرافتی برای\nشب‌های زمستان",heroText:"کت‌ها و جلیقه‌های زنانه با برش‌های ظریف، از صدفی روشن تا مشکی شب.",heroPrimary:{label:"دیدن کالکشن",href:"/shop"},heroSecondary:{label:"انتخاب استایل",href:"/stylist"},newTitle:"تازه‌های آون",storyImageId:photos.roz,storyKicker:"انتخاب روز",storyTitle:"به رنگ رز",storyText:"جلیقهٔ صورتی در کنار سفید، برای یک روز آرام.",storyLink:{label:"دیدن جلیقهٔ رز",href:"/p/roz"},showCategories:false},
  };
  for (const [key,value] of Object.entries(settings)) await q("insert into settings(key,value) values($1,$2)",[key,JSON.stringify(value)]);
  console.log("Prepared six sample looks for private preview");
} finally { await db.end(); }
