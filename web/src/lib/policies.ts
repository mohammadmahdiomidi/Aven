import "server-only";
import { cache } from "react";
import { and, eq, inArray, ne } from "drizzle-orm";
import { getDb, schema } from "./db";

const rules = [
  { href: "/pages/terms", label: "شرایط خرید" },
  { href: "/pages/returns", label: "تعویض و بازگشت" },
  { href: "/pages/privacy", label: "حریم خصوصی" },
];

export const policies = cache(async () => {
  const db = await getDb();
  const p = schema.pages;
  const rows = await db.select({ slug: p.slug }).from(p).where(and(
    inArray(p.slug, rules.map(r => r.href.slice(7))), eq(p.status, "published"), ne(p.content, ""),
  ));
  const live = new Set(rows.map(r => "/pages/" + r.slug));
  return { published: rules.filter(r => live.has(r.href)), missing: rules.filter(r => !live.has(r.href)) };
});
