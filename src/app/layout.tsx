import type { Metadata, Viewport } from "next";
import { Anek_Bangla, Anek_Latin, Tiro_Bangla } from "next/font/google";
import "./globals.css";

const anekLatin = Anek_Latin({ subsets: ["latin"], variable: "--font-anek-latin" });
const anekBangla = Anek_Bangla({ subsets: ["bengali"], preload: false, variable: "--font-anek-bangla" });
const tiro = Tiro_Bangla({ subsets: ["latin"], weight: "400", variable: "--font-tiro" });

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
    <html lang="en" className={`${anekLatin.variable} ${anekBangla.variable} ${tiro.variable}`}>
      <body>{children}</body>
    </html>
  );
}
