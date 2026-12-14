import { eq, and, gt } from "drizzle-orm";
import { requireAdmin } from "@/lib/admin";
import { getDb, schema } from "@/lib/db";
import { fa } from "@/lib/format";
import { getSetting } from "@/lib/settings";
import { activeGateway } from "@/lib/payments";
import { policies } from "@/lib/policies";

export const metadata = { title:"آمادگی افتتاح" };

export default async function Launch() {
  await requireAdmin("settings");
  const db = await getDb();
  const [gateway,payment,sms,shop,store,legal,products,shipping,variants] = await Promise.all([
    activeGateway(),getSetting("payment"),getSetting("sms"),getSetting("shop"),getSetting("store"),policies(),
    db.query.products.findMany({where:eq(schema.products.status,"active")}),
    db.query.shippingMethods.findMany({where:eq(schema.shippingMethods.isActive,true)}),
    db.select({id:schema.variants.productId, size:schema.variants.size}).from(schema.variants)
      .where(and(eq(schema.variants.isActive,true),gt(schema.variants.stock,0))),
  ]);
  const issues = products.map(p => {
    const live = variants.filter(v => v.id === p.id);
    const notes = [
      !live.length && "بدون موجودی",
      p.images.length < 2 && "تصویر جلو و پشت",
      !p.fabric && "جنس",
      !p.care && "نگهداری",
      !p.shortDescription && !p.description && "توضیح",
      p.hasSizes && !p.fit && "فرم",
      p.hasSizes && !p.modelInfo && "اطلاعات مدل",
      p.hasSizes && live.some(v => !p.measurements.some(m => m.size === v.size && (m.bust || m.waist || m.hip))) && "اندازهٔ سایزهای موجود",
      !p.occasions.length && "مناسبت",
      p.shortDescription.includes("نمونه") && "متن نمونه",
    ].filter(Boolean);
    return {p,notes};
  }).filter(x => x.notes.length);
  const checks: [string,boolean,string][] = [
    ["محصول فعال دارای موجودی", products.some(p=>variants.some(v=>v.id===p.id)), "/admin/products"],
    ["روش ارسال فعال", shipping.length>0, "/admin/shipping"],
    ["تقویم تعطیلات وارد شده", !!shop.holidays.trim(), "/admin/settings/shop"],
    ["اطلاعات تماس و نشانی فروشنده", !!(store.email && store.address), "/admin/settings/store"],
    ["شرایط، بازگشت و حریم خصوصی منتشر شده", !legal.missing.length, "/admin/pages"],
    ["تنظیم درگاه غیرآزمایشی", !!gateway && gateway !== "test" && !payment.sandbox, "/admin/settings/payment"],
    ["تنظیم ارسال پیامک ورود", !!(sms.enabled && sms.provider !== "log" && sms.apiKey && sms.otpTemplate), "/admin/settings/sms"],
  ];
  return <>
    <div className="ad-top"><h1>آمادگی افتتاح</h1></div>
    <p>نمایش فروشگاه — {store.comingSoon ? "به‌زودی" : "فعال"} · {fa(checks.filter(c=>c[1]).length)} از {fa(checks.length)} مورد تنظیم شده</p>
    <div className="box">
      {checks.map(([name,ok,url]) => <div className="row" key={name}><a href={url}>{name}</a><span className="sp"/><b>{ok ? "انجام شده" : "نیاز به بررسی"}</b></div>)}
      <p className="note">این بررسی از روی داده‌هاست. یک تراکنش و استرداد مجاز، تحویل پیامک، اعتبار مجوزها، تعطیلات، ظرفیت ارسال و صحت متن‌ها باید جداگانه بررسی شوند.</p>
    </div>
    <div className="box scroll"><h2>کنترل کاتالوگ · {fa(issues.length)} مورد از {fa(products.length)} محصول</h2>
      <table className="tbl"><thead><tr><th>محصول</th><th>برای بررسی</th></tr></thead><tbody>
        {issues.map(({p,notes}) => <tr key={p.id}><td><a href={`/admin/products/${p.id}`}>{p.name}</a></td><td>{notes.join("، ")}</td></tr>)}
      </tbody></table>
    </div>
  </>;
}
