/** منبع ورود (utm_source / ?src=) و کد دعوت (?ref=) از کوکی‌هایی که Track (مرورگر) می‌گذارد. */
import "server-only";
import { cookies } from "next/headers";

export const SRC_COOKIE = "aven_src";
export const REF_COOKIE = "aven_ref";

export async function readAttribution() {
  const jar = await cookies();
  let source = "";
  let campaign = "";
  try {
    const v = JSON.parse(decodeURIComponent(jar.get(SRC_COOKIE)?.value || "{}"));
    source = String(v.s || "").slice(0, 60);
    campaign = String(v.c || "").slice(0, 80);
  } catch {}
  const ref = (jar.get(REF_COOKIE)?.value || "").replace(/[^A-Z0-9]/gi, "").toUpperCase().slice(0, 12);
  return { source, campaign, ref };
}
