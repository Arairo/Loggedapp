import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "@fontsource-variable/atkinson-hyperlegible-next/wght.css";
import "./globals.css";
import { Opening } from "@/components/opening";
import { startOpening } from "@/lib/opening";
import { startTheme } from "@/lib/theme";

// Archivo, set slightly wide, for the logo, headings and project names. Licence: fonts/OFL.txt
const archivo = localFont({ src: "./fonts/archivo-wide.woff2", weight: "600 800", variable: "--font-archivo", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Logged", template: "%s | Logged" },
  description: "Every project you build, kept in one place from first idea to finished.",
  robots: { index: false },
};
// resizes-content keeps the bottom button above the phone's keyboard.
export const viewport: Viewport = {
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#ffffff" }, { media: "(prefers-color-scheme: dark)", color: "#1b201e" }],
  colorScheme: "light dark", viewportFit: "cover", interactiveWidget: "resizes-content",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={archivo.variable} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: startTheme + ";" + startOpening }} /></head>
      <body>{children}<Opening /></body>
    </html>
  );
}
