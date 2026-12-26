import type { MetadataRoute } from "next";

// Deixa o sistema instalável (Tela de Início / app no computador). Necessário para o Web Push no iPhone.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "UniDiFranco",
    short_name: "UniDiFranco",
    description: "Sistema interno de gestão de alunos",
    lang: "pt-BR",
    start_url: "/alunos",
    scope: "/",
    display: "standalone",
    background_color: "#E9EFF7",
    theme_color: "#001780",
    icons: [
      { src: "/icones/icone-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icones/icone-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icones/icone-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
