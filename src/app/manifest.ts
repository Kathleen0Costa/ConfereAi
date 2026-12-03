import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ConfereAI · Gestão patrimonial",
    short_name: "ConfereAI",
    lang: "pt-BR",
    start_url: "/dashboard",
    display: "standalone",
    theme_color: "#F8F9FB",
    background_color: "#F8F9FB",
    icons: [
      {
        src: "/confere-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/confere-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
    ],
  };
}
