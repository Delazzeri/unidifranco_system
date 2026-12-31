import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // Versão de cada publicação (não o commit: a Vercel recusa o Redeploy do mesmo commit): tela aberta desde antes de uma atualização recarrega sozinha na próxima troca de
  // página, em vez de chamar funções do servidor que mudaram ("Server Action ... was not found"). Local: sem versão.
  deploymentId: process.env.VERCEL_DEPLOYMENT_ID?.replace(/^dpl_/, "").slice(0, 32) || undefined,
  poweredByHeader: false,
  // "Interessados" virou "Leads" (31/12/2026): links salvos e avisos antigos continuam abrindo.
  async redirects() {
    return ["/interessados", "/ex-alunos"].map((source) => ({ source, destination: "/leads", permanent: false }));
  },
  async headers() {
    return [
      // Segurança em todas as páginas: não abre dentro de outro site (golpe de clique), não adivinha tipo de
      // arquivo, não vaza o endereço para outros sites e não pede câmera/microfone/localização.
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive, nosnippet, noimageindex" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
          {
            key: "Content-Security-Policy",
            value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'",
          },
        ],
      },
      // Service worker (Fase 6): sempre a versão mais nova e só scripts do próprio site.
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
        ],
      },
    ];
  },
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
