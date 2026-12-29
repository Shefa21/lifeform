import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "LIFEFORM",
    short_name: "LIFEFORM",
    description: "A simple daily activity log.",
    start_url: "/",
    display: "standalone",
    background_color: "#F5F7F2",
    theme_color: "#F5F7F2",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
