// Telas do menu em grupos (submenus). Usado pelo menu do computador, pela barra do celular e pelas abas do grupo.
// Grupo com uma tela só vira link direto.

export type Item = { href: string; rotulo: string; curto: string; icone: string };
/** noMais: no celular, as telas do grupo ficam no painel "Mais" em vez de na barra. */
export type Grupo = { id: string; rotulo: string; icone: string; telas: Item[]; noMais?: boolean };

// Ícones no estilo do Lucide (licença ISC).
export const GRUPOS: Grupo[] = [
  {
    id: "alunos",
    rotulo: "Alunos",
    icone: "M9 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21c0-4 3-6 7-6s7 2 7 6M17 11a3 3 0 1 0 0-6M22 21c0-3-2-5-4-5.5",
    telas: [
      { href: "/alunos", rotulo: "Lista de alunos", curto: "Lista", icone: "M9 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21c0-4 3-6 7-6s7 2 7 6M17 11a3 3 0 1 0 0-6M22 21c0-3-2-5-4-5.5" },
      { href: "/alunos/galeria", rotulo: "Galeria de formandos", curto: "Galeria", icone: "M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM8.5 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM21 15l-5-5L5 21" },
    ],
  },
  {
    id: "acompanhamento",
    rotulo: "Acompanhamento",
    icone: "M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9",
    noMais: true,
    telas: [
      { href: "/acompanhamento", rotulo: "Pendências", curto: "Pendências", icone: "M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9" },
      { href: "/registros", rotulo: "Registros", curto: "Registros", icone: "M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M9 5a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2M9 5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2M9 14l2 2 4-4" },
    ],
  },
  {
    id: "comercial",
    rotulo: "Comercial",
    icone: "M3 11v2a1 1 0 0 0 1 1h3l8 5V5L7 10H4a1 1 0 0 0-1 1zM19 9a4 4 0 0 1 0 6M7 14l1.5 6h2.5l-1-4.5",
    telas: [
      { href: "/leads", rotulo: "Leads", curto: "Leads", icone: "M15 19c0-3-2.5-5-6-5s-6 2-6 5M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM19 8v6M22 11h-6" },
      { href: "/indicacoes", rotulo: "Indicações", curto: "Indicações", icone: "M18 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM18 22a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM8.6 13.5l6.8 4M15.4 6.5l-6.8 4" },
      { href: "/placas", rotulo: "Placas", curto: "Placas", icone: "M12 22s8-7.5 8-13a8 8 0 1 0-16 0c0 5.5 8 13 8 13zM12 12a3 3 0 1 0 0-6 3 3 0 0 0 0 6z" },
    ],
  },
  {
    id: "financeiro",
    rotulo: "Financeiro",
    icone: "M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6",
    telas: [
      // Recebimentos, Despesas e Ajustes ficam no topo da própria tela (financeiro/filtro.tsx).
      { href: "/financeiro", rotulo: "Financeiro", curto: "Financeiro", icone: "M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" },
    ],
  },
  {
    id: "dashboard",
    rotulo: "Dashboard",
    icone: "M4 20V10M10 20V4M16 20v-7M22 20H2",
    telas: [{ href: "/dashboard", rotulo: "Dashboard", curto: "Dashboard", icone: "M4 20V10M10 20V4M16 20v-7M22 20H2" }],
  },
];

/** Rodapé do menu no computador; no celular, no painel "Mais". */
export const SISTEMA: Item[] = [
  { href: "/configuracoes", rotulo: "Configurações", curto: "Ajustes", icone: "M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z" },
  { href: "/notificacoes", rotulo: "Notificações", curto: "Avisos", icone: "M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0" },
  { href: "/plataformas", rotulo: "Acessos da escola", curto: "Acessos", icone: "M2.59 17.41A2 2 0 0 0 2 18.83V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.17a2 2 0 0 0 1.42-.59l.81-.81a6.5 6.5 0 1 0-4-4zM16.5 7.5h.01" },
];

const TELAS = [...GRUPOS.flatMap((g) => g.telas), ...SISTEMA];

/** Tela ativa: a de endereço mais longo que combina (Galeria fica dentro de /alunos). */
export function hrefAtivo(pathname: string): string | null {
  const combinam = TELAS.filter((i) => pathname === i.href || pathname.startsWith(`${i.href}/`));
  return combinam.sort((a, b) => b.href.length - a.href.length)[0]?.href ?? null;
}

export function grupoAtivo(pathname: string): Grupo | null {
  const href = hrefAtivo(pathname);
  return GRUPOS.find((g) => g.telas.some((t) => t.href === href)) ?? null;
}
