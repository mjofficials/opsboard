import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Opsboard",
    short_name: "Opsboard",
    description: "Projects, tickets and teams in one place",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#efebfb",
    theme_color: "#6d3fe0",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
