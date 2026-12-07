"use server";
import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { getCustomer } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { toLatinDigits } from "@/lib/format";

export async function saveSizes(fd: FormData) {
  const c = await getCustomer();
  if (!c) return;
  const num = (k: string) => {
    const v = Number(toLatinDigits(String(fd.get(k) || "")).replace(/[^\d.]/g, ""));
    return v > 0 && v < 300 ? v : undefined;
  };
  const db = await getDb();
  await db.update(schema.customers).set({ sizes: { h: num("h"), b: num("b"), w: num("w"), hp: num("hp") } }).where(eq(schema.customers.id, c.id));
  revalidatePath("/account/sizes");
}

export async function saveProfile(fd: FormData) {
  const c = await getCustomer();
  if (!c) return;
  const db = await getDb();
  await db.update(schema.customers).set({ name: String(fd.get("name") || "").slice(0, 80), email: String(fd.get("email") || "").slice(0, 120) }).where(eq(schema.customers.id, c.id));
  revalidatePath("/account");
}

export async function deleteAddress(fd: FormData) {
  const c = await getCustomer();
  if (!c) return;
  const db = await getDb();
  await db.delete(schema.addresses).where(and(eq(schema.addresses.id, Number(fd.get("id"))), eq(schema.addresses.customerId, c.id)));
  revalidatePath("/account/addresses");
}

export async function saveBirthday(fd: FormData) {
  const c = await getCustomer();
  if (!c) return;
  const m = Number(fd.get("bm"));
  const d = Number(fd.get("bd"));
  const ok = m >= 1 && m <= 12 && d >= 1 && d <= (m <= 6 ? 31 : m <= 11 ? 30 : 30);
  const db = await getDb();
  await db
    .update(schema.customers)
    .set({ birthday: ok ? `${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}` : "" })
    .where(eq(schema.customers.id, c.id));
  revalidatePath("/account/sizes");
}
