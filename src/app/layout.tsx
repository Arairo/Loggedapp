import type { Metadata, Viewport } from "next";
import "@fontsource-variable/atkinson-hyperlegible-next/wght.css";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Logged", template: "%s | Logged" },
  description: "Every project you build, kept in one place from first idea to finished.",
  robots: { index: false },
};
// resizes-content keeps the bottom button above the phone's keyboard.
export const viewport: Viewport = { themeColor: "#ffffff", viewportFit: "cover", interactiveWidget: "resizes-content" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
