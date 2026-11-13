import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import AppShell from "@/components/shell/AppShell";
import { THEME_BOOT } from "@/lib/theme-boot";

// Both typefaces ship with the app (see src/fonts/README.md), so nothing is fetched from a font service.
const geist = localFont({ src: "../fonts/Geist-Variable.woff2", weight: "100 900", variable: "--font-geist", display: "swap" });
const geistMono = localFont({ src: "../fonts/GeistMono-Variable.woff2", weight: "100 900", variable: "--font-geist-mono", display: "swap" });

const description = "Fifty Excel rent-roll reports, cleaned into one database you can question in plain English. Every answer shows the SQL behind it.";
// The deployed address, so shared links carry a preview image with a full address. Vercel supplies its own;
// anywhere else, set NEXT_PUBLIC_SITE_URL.
const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const site = process.env.NEXT_PUBLIC_SITE_URL || (vercel ? `https://${vercel}` : undefined);

export const metadata: Metadata = {
  ...(site ? { metadataBase: new URL(site) } : {}),
  title: { default: "Property Intelligence", template: "%s | Property Intelligence" },
  description,
  openGraph: { title: "Property Intelligence", description, siteName: "Property Intelligence", type: "website" },
  twitter: { card: "summary_large_image", title: "Property Intelligence", description },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    // the theme attribute is set before React starts, so the server and browser markup may differ on it
    <html lang="en" className={`${geist.variable} ${geistMono.variable}`} suppressHydrationWarning>
      <body>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT }} />
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
