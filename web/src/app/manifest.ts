import type { MetadataRoute } from "next";

/** نصب سایت روی گوشی مثل اپ (PWA). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Aven Collection",
    short_name: "Aven",
    description: "فروشگاه لباس لوکس Aven",
    lang: "fa",
    dir: "rtl",
    start_url: "/?src=app",
    scope: "/",
    display: "standalone",
    background_color: "#F4EFE6",
    theme_color: "#1A1A1A",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
