import type { MetadataRoute } from "next";

// Sistema interno: nenhum robô de busca deve ler ou indexar páginas (junto com o noindex do layout e o X-Robots-Tag).
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", disallow: "/" } };
}
