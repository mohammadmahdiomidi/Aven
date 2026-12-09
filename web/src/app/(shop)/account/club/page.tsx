import { getCustomer } from "@/lib/auth";
import { toman } from "@/lib/format";
import { customerTier } from "@/lib/orders";
import { AccountShell } from "../shell";
import { TierCard } from "../tier";
import { Hero3DView } from "@/components/shop/Hero3D";

export const dynamic = "force-dynamic";

export default async function Club() {
  const c = await getCustomer();
  const t = c ? await customerTier(c.id) : null;
  return (
    <AccountShell path="/account/club" title="باشگاه Aven">
      {t && (
        <>
          <div className="club-3d"><Hero3DView kind="card" label={`${t.cur.nameEn} member`} sub={c?.name || ""} /></div>
          <TierCard t={t} />
          <div className="cards3">
            {t.tiers.map((x) => (
              <div key={x.key} className={`card${x.key === t.cur.key ? " on" : ""}`}>
                <b>{x.name}</b>
                <span>{x.min ? `از ${toman(x.min)} خرید در سال` : "با اولین خرید"}</span>
                <ul style={{ margin: "8px 0 0", paddingInlineStart: "1.1em", fontSize: 14.5, fontWeight: 300 }}>{x.benefits.map((b) => <li key={b}>{b}</li>)}</ul>
              </div>
            ))}
          </div>
          <p className="note">سطح بر اساس مجموع خرید پرداخت‌شدهٔ ۱۲ ماه اخیر محاسبه می‌شود.</p>
        </>
      )}
    </AccountShell>
  );
}
