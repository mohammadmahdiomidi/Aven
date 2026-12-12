import { redirect } from "next/navigation";
import { adminFor, requireAdmin } from "@/lib/admin";
import { logAdmin } from "@/lib/audit";
import { fa, jdatetime } from "@/lib/format";
import { imageUrl, mediaUrl } from "@/lib/media";
import { mediaStats, purgeOrphanMedia } from "@/lib/media-cleanup";
import { Confirm } from "@/components/admin/Confirm";
import { Flash, type SP } from "@/components/admin/Flash";

export const metadata = { title: "رسانه‌ها" };

const mb = (b: number) => `${(b / 1048576).toFixed(1).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[+d])} مگابایت`;

async function purge() {
  "use server";
  const a = await adminFor("catalog");
  const r = await purgeOrphanMedia();
  await logAdmin(a.id, "media.purge", `${r.deleted} file(s)`, `${Math.round(r.freedBytes / 1024)} KB`);
  redirect(`/admin/media?ok=${encodeURIComponent(r.deleted ? `${fa(r.deleted)} فایل بلااستفاده (${mb(r.freedBytes)}) پاک شد.` : "فایل بلااستفاده‌ای برای حذف وجود نداشت.")}`);
}

export default async function MediaPage({ searchParams }: { searchParams: SP }) {
  await requireAdmin("catalog");
  const st = await mediaStats();
  return (
    <>
      <div className="ad-top">
        <h1>رسانه‌ها و پاک‌سازی فضا</h1>
        {st.orphanCount > 0 && (
          <form action={purge}>
            <Confirm text={`${st.orphanCount} فایل بلااستفاده به‌طور دائمی از سرور حذف شوند؟`} label={`پاک‌سازی ${fa(st.orphanCount)} فایل بلااستفاده`} className="btn bad" />
          </form>
        )}
      </div>
      <p className="note" style={{ marginTop: -8 }}>فایل‌هایی که بیش از ۲۴ ساعت پیش بارگذاری شده‌اند و دیگر در هیچ محصول، دسته، لوک‌بوک، مقاله، نظر یا تنظیمی استفاده نمی‌شوند اینجا نشان داده می‌شوند.</p>
      <Flash sp={await searchParams} />
      <div className="kpis">
        <div className="kpi"><span>کل فایل‌های رسانه</span><b>{fa(st.totalCount)}</b><span>{mb(st.totalBytes)}</span></div>
        <div className="kpi"><span>فایل‌های بلااستفاده (قدیمی‌تر از ۲۴ ساعت)</span><b>{fa(st.orphanCount)}</b><span>{mb(st.orphanBytes)} قابل آزادسازی</span></div>
      </div>
      <div className="box scroll">
        <table className="tbl">
          <thead><tr><th>پیش‌نمایش</th><th>نام فایل</th><th>نوع</th><th className="num">حجم</th><th>تاریخ</th></tr></thead>
          <tbody>
            {st.orphans.map((m) => (
              <tr key={m.id}>
                <td style={{ width: 56 }}>{m.kind === "image" ? <img src={imageUrl(m, 400)} alt="" /> : <a href={mediaUrl(m.path)} target="_blank" rel="noopener">فایل</a>}</td>
                <td className="ltr">{m.originalName || m.path}</td>
                <td>{m.kind === "image" ? "عکس" : m.kind === "video" ? "فیلم" : m.kind}</td>
                <td className="num">{mb(m.size)}</td>
                <td>{jdatetime(m.createdAt)}</td>
              </tr>
            ))}
            {!st.orphans.length && <tr><td colSpan={5} className="note">همهٔ فایل‌های رسانه در حال استفاده‌اند.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
