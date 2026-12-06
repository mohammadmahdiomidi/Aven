import type { NextConfig } from "next";

// خروجی standalone: برای سرور یک پوشهٔ مستقل با node_modules لازم ساخته می‌شود (docs/web/DEPLOY.md).
const config: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  // عکس‌ها هنگام بارگذاری در پنل با sharp به WebP در چند اندازه تبدیل می‌شوند؛ بهینه‌سازی دوباره لازم نیست.
  images: { unoptimized: true },
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
  serverExternalPackages: ["sharp", "@node-rs/argon2", "@electric-sql/pglite"],
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default config;
