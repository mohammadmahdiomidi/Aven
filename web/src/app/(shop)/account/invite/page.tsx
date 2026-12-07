import crypto from "node:crypto";
import { and, eq, inArray, sql } from "drizzle-orm";
import { getCustomer } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { toman } from "@/lib/format";
import { getSetting } from "@/lib/settings";
import { AccountShell } from "../shell";
import { CopyBox } from "./copy";

export const dynamic = "force-dynamic";

const ALPHA = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

export default async function Invite() {
  const c = await getCustomer();
  const rs = await getSetting("referral");
  const db = await getDb();
  let code = c?.refCode ?? "";
  if (c && !code && rs.enabled) {
    for (let i = 0; i < 5 && !code; i++) {
      const cand = Array.from(crypto.randomBytes(6), (b) => ALPHA[b % ALPHA.length]).join("");
      const r = await db.update(schema.customers).set({ refCode: cand }).where(and(eq(schema.customers.id, c.id), sql`not exists (select 1 from ${schema.customers} x where x.ref_code = ${cand})`)).returning({ id: schema.customers.id });
      if (r.length) code = cand;
    }
  }
  const [st] = c
    ? await db.select({ n: sql<number>`count(*)::int` }).from(schema.orders).where(and(eq(schema.orders.referrerId, c.id), inArray(schema.orders.status, ["paid", "processing", "shipped", "delivered"])))
    : [{ n: 0 }];
  const site = (process.env.SITE_URL || "").replace(/\/$/, "");
  const link = `${site}/?ref=${code}`;
  return (
    <AccountShell path="/account/invite" title="دعوت از دوستان">
      {!rs.enabled ? (
        <p className="note">این امکان فعلاً فعال نیست.</p>
      ) : (
        <div style={{ maxWidth: 600 }}>
          <p>
            دوستانتان را به Aven دعوت کنید: آن‌ها در <b>اولین خرید {rs.friendPercent.toLocaleString("fa-IR")}٪ تخفیف</b> می‌گیرند
            {rs.reward > 0 && <> و شما پس از خریدشان <b>کارت هدیهٔ {toman(rs.reward)}</b> هدیه می‌گیرید</>}.
          </p>
          <CopyBox text={link} share={`با این لینک در اولین خریدت از Aven Collection ${rs.friendPercent}٪ تخفیف بگیر: ${link}`} />
          <p className="note">کد شما: <b className="ltr">{code}</b> · تاکنون {Number(st.n).toLocaleString("fa-IR")} دوست با دعوت شما خرید کرده‌اند.</p>
        </div>
      )}
    </AccountShell>
  );
}
