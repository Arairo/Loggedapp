import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Logged", short_name: "Logged", description: "Remembers your projects for you.",
    start_url: "/", display: "standalone", background_color: "#ffffff", theme_color: "#ffffff",
    // Press and hold the app's icon on Android.
    shortcuts: [{ name: "Add to log", url: "/add", icons: [{ src: "/icon-192.png", sizes: "192x192", type: "image/png" }] }],
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
