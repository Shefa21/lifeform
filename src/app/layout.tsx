import type { Metadata, Viewport } from "next";
import { Anek_Bangla, Anek_Latin, Tiro_Bangla } from "next/font/google";
import localFont from "next/font/local";
import "./globals.css";

const anekLatin = Anek_Latin({ subsets: ["latin"], variable: "--font-anek-latin" });
const anekBangla = Anek_Bangla({ subsets: ["bengali"], preload: false, variable: "--font-anek-bangla" });
const tiro = Tiro_Bangla({ subsets: ["latin"], weight: "400", variable: "--font-tiro" });

// Today's sentences and small details. Only the weights that are used, so the page opens at once.
const say = localFont({ src: "../fonts/anek-heavy-latin.woff2", weight: "800", variable: "--say-latin" });
const sayBangla = localFont({ src: "../fonts/anek-heavy-bengali.woff2", weight: "800", preload: false, variable: "--say-bangla" });
const tell = localFont({ src: "../fonts/anek-light-latin.woff2", weight: "300", variable: "--tell-latin" });
const tellBangla = localFont({ src: "../fonts/anek-light-bengali.woff2", weight: "300", preload: false, variable: "--tell-bangla" });

export const metadata: Metadata = {
  title: { default: "LIFEFORM", template: "%s · LIFEFORM" },
  description: "A simple daily activity log.",
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: "LIFEFORM", statusBarStyle: "default" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#F5F7F2",
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${anekLatin.variable} ${anekBangla.variable} ${tiro.variable} ${say.variable} ${sayBangla.variable} ${tell.variable} ${tellBangla.variable}`}>
      <body>{children}</body>
    </html>
  );
}
