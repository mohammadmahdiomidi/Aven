"use server";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { clientInfo, createSession, destroySession, rateLimited, verifyPassword } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";

export async function login(fd: FormData) {
  const username = String(fd.get("username") || "").trim().toLowerCase();
  const password = String(fd.get("password") || "");
  const { ip } = await clientInfo();
  if ((await rateLimited(`adm:ip:${ip}`, 10, 900)) || (await rateLimited(`adm:u:${username}`, 8, 900))) redirect("/admin/login?e=rate");
  const db = await getDb();
  const a = await db.query.admins.findFirst({ where: eq(schema.admins.username, username) });
  const ok = a && a.isActive && (await verifyPassword(a.passwordHash, password));
  if (!ok) redirect("/admin/login?e=1");
  await db.update(schema.admins).set({ lastLoginAt: new Date() }).where(eq(schema.admins.id, a.id));
  await createSession("admin", a.id);
  redirect("/admin");
}

export async function logout() {
  await destroySession("admin");
  redirect("/admin/login");
}
