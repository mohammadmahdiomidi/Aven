import type { Metadata, Viewport } from "next";
import "@/styles/fonts.css";

export const metadata: Metadata = {
  robots: process.env.STAGING === "1" || process.env.AVEN_PREVIEW === "1" ? { index:false, follow:false } : undefined,
  metadataBase: new URL(process.env.SITE_URL || "http://localhost:3100"),
  title: { default: "Aven Collection", template: "%s — Aven Collection" },
  icons: { icon: "/favicon.svg", apple: "/icons/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "Aven", statusBarStyle: "black-translucent" },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#1A1A1A" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fa" dir="rtl">
      <body>{children}</body>
    </html>
  );
}
