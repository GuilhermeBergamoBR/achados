import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Achados",
    short_name: "Achados",
    description: "O que vale a pena, encontra você.",
    lang: "pt-BR",
    start_url: "/achados",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#F4F7F4",
    theme_color: "#F4F7F4",
    categories: ["shopping", "lifestyle"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    // atalhos do ícone (Android: toque longo). O iOS ignora.
    shortcuts: [
      { name: "Novo monitoramento", short_name: "Novo", url: "/monitores/novo", icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }] },
      { name: "Achados", short_name: "Achados", url: "/achados", icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }] },
    ],
  };
}
