/** علاقه‌مندی‌ها: مشتری واردشده در حسابش؛ مهمان در کوکی (بعد از ورود ادغام می‌شود). */
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { getCustomer } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { body, forbidden, json, sameOrigin } from "@/lib/http";

const COOKIE = "aven_w";
const parse = (s?: string) => (s || "").split(",").map(Number).filter((n) => Number.isInteger(n) && n > 0).slice(-100);

export async function GET() {
  const c = await getCustomer();
  return json({ ids: c ? c.wishlist : parse((await cookies()).get(COOKIE)?.value) });
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) return forbidden();
  const { id } = await body<{ id: number }>(req);
  const pid = Number(id);
  if (!Number.isInteger(pid) || pid <= 0) return json({ ok: false }, 400);
  const c = await getCustomer();
  const jar = await cookies();
  const list = c ? c.wishlist : parse(jar.get(COOKIE)?.value);
  const on = !list.includes(pid);
  const next = (on ? [...list, pid] : list.filter((x) => x !== pid)).slice(-100);
  if (c) {
    const db = await getDb();
    await db.update(schema.customers).set({ wishlist: next }).where(eq(schema.customers.id, c.id));
  } else {
    jar.set(COOKIE, next.join(","), { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365, secure: process.env.NODE_ENV === "production" });
  }
  return json({ ok: true, on, ids: next });
}
