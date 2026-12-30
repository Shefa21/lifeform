import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";

// Anek in two voices: heavy and condensed for what people wrote, light for the small details.
// Only these weights are loaded, and Bangla only when there is some, so every page opens at once.
const say = localFont({ src: "../fonts/anek-heavy-latin.woff2", weight: "800", variable: "--say-latin" });
const sayBangla = localFont({ src: "../fonts/anek-heavy-bengali.woff2", weight: "800", preload: false, variable: "--say-bangla" });
const tell = localFont({ src: "../fonts/anek-light-latin.woff2", weight: "300", variable: "--tell-latin" });
const tellBangla = localFont({ src: "../fonts/anek-light-bengali.woff2", weight: "300", preload: false, variable: "--tell-bangla" });

export const metadata: Metadata = {
  title: { default: "LIFEFORM", template: "%s · LIFEFORM" },
  description: "A simple daily activity log.",
  robots: { index: false, follow: false },
  // On a home screen the valley goes on under the clock
  appleWebApp: { capable: true, title: "LIFEFORM", statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#131b25",
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${say.variable} ${sayBangla.variable} ${tell.variable} ${tellBangla.variable}`}>
      <body>{children}</body>
    </html>
  );
}
