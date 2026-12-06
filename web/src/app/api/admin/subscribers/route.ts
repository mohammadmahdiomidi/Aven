/** خروجی CSV خبرنامه (با BOM تا اکسل فارسی را درست نشان دهد). */
import { asc } from "drizzle-orm";
import { can, getAdmin } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";

export async function GET() {
  const a = await getAdmin();
  if (!a || !can(a.role, "marketing")) return new Response("forbidden", { status: 403 });
  const db = await getDb();
  const rows = await db.select().from(schema.subscribers).orderBy(asc(schema.subscribers.id));
  const esc = (s: string) => `"${s.replace(/"/g, '""').replace(/^[=+\-@]/, "'$&")}"`;
  const csv = "﻿contact,created_at\n" + rows.map((r) => `${esc(r.contact)},${r.createdAt.toISOString()}`).join("\n");
  return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="aven-subscribers.csv"', "Cache-Control": "no-store" } });
}
