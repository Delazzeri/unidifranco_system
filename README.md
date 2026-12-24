# Unidifranco – sistema de gestão de alunos

Regras e fases do projeto: veja [CLAUDE.md](CLAUDE.md).

## Rodar localmente
1. `npm install`
2. Copie `.env.example` para `.env.local` e preencha.
3. `npm run dev` e abra http://localhost:3000

## Comandos
- `npm run lint` / `npm run typecheck` / `npm run build`
- `npm run db:types` – regenera `src/lib/supabase/database.types.ts` a partir do projeto ligado (`npx supabase link`)
- `npm run verificar:rls` – testa pela API que visitantes e usuários inativos não acessam dados
