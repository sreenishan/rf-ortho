import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "RF Health Ortho",
    short_name: "RF Ortho",
    description: "Orthopaedic EMR and surgery case tracker",
    start_url: "/today",
    display: "standalone",
    orientation: "any",
    background_color: "#fafaf8",
    theme_color: "#0f766e",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
