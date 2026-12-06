/** خروجی CSV گزارش‌ها (با BOM برای اکسل). */
import { can, getAdmin } from "@/lib/auth";
import { range, salesReport, TABLES } from "@/lib/reports";

export async function GET(req: Request) {
  const a = await getAdmin();
  if (!a || !can(a.role, "orders")) return new Response("forbidden", { status: 403 });
  const u = new URL(req.url);
  const t = u.searchParams.get("t") as keyof typeof TABLES;
  if (!(t in TABLES)) return new Response("bad table", { status: 400 });
  const r = range(u.searchParams.get("from") || "", u.searchParams.get("to") || "");
  const rep = await salesReport(r.start, r.end);
  const esc = (s: unknown) => `"${String(s).replace(/"/g, '""').replace(/^[=+\-@]/, "'$&")}"`;
  const csv = "﻿" + ["name,count,revenue_toman", ...rep[t].map((x) => [esc(x.k), x.units, x.revenue].join(","))].join("\n");
  return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="aven-${t}-${r.from.replace(/\//g, "")}-${r.to.replace(/\//g, "")}.csv"`, "Cache-Control": "no-store" } });
}
