import type { MetadataRoute } from "next";

export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  const site = process.env.SITE_URL || "http://localhost:3100";
  // نسخهٔ آزمایشی (staging) هرگز نباید در گوگل بیاید
  if (process.env.STAGING === "1") return { rules: [{ userAgent: "*", disallow: "/" }] };
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/api", "/account", "/checkout", "/order", "/invoice", "/pay", "/r/", "/review", "/returns", "/vip"] }],
    sitemap: `${site}/sitemap.xml`,
  };
}
