# CLAUDE.md - Sistema de gestão de alunos

## Contrato
- Este arquivo manda. Se algo aqui conflitar com o pedido ou com a documentação atual, pare e pergunte.
- Todas as fases (1 a 8) com código concluído em 26/12/2026. Faltam só os testes do usuário em "Pendências para o
  usuário revisar". Nada novo sem pedido do usuário.
- Fase 2: Drive autorizado na conta da escola em 24/12/2026 (pasta `ALUNOS` criada; variáveis na Vercel). Falha no Drive
  nunca impede o cadastro. Partes do Drive da Fase 3 feitas em 24/12/2026, a pedido do usuário.
- Antes de usar APIs de Next.js, Supabase e Google, confira a documentação da versão instalada.

## Produto
Sistema interno para os donos de uma escola (EJA, supletivo, pós EAD): cadastro, andamento e finalização de alunos, documentos no Google Drive e dashboards. Sem cadastro público. Interface em pt-BR.
Os donos são Frank e Glores. Nunca usar a palavra "sócios" (nem "sócio"/"sócia") em tela, texto, código ou documentação:
use os nomes, "donos" ou "equipe".

## Stack
- Next.js (App Router), TypeScript strict, Tailwind CSS
- Supabase (Auth, Postgres, RLS) com `@supabase/ssr`
- Google Drive API, somente no servidor
- Deploy na Vercel

## Regras
- RLS em toda tabela. Nunca desativar para "fazer funcionar".
- Chave secreta do Supabase e credenciais do Google nunca vão para o cliente nem para o Git.
- Aluno real que sai: status `cancelado`. Excluir só pela função `excluir_aluno` (botão na ficha, senha de
  exclusão conferida no banco; decisão de 24/12/2026 para testes com alunos fictícios). Apaga também a pasta no Drive.
  O próximo cadastro segue do maior número em uso (31/12/2026): excluir o último libera o número dele; número do meio não é reaproveitado.
- `historico` é escrito apenas por trigger e só é apagado junto com o aluno, por `excluir_aluno`.
  `atividades` nunca é alterado nem apagado.
- Schema só muda por migration em `supabase/migrations/`.
- Funções de gatilho sem EXECUTE para anon/authenticated (gatilho dispara sem isso); `usuario_ativo()` só para
  authenticated (migration `fase1_permissoes_funcoes`, 26/12/2026). Função nova de gatilho: revogar também.
- Neste projeto tabela nova não dá permissão automática nem ao `service_role` (chave secreta do servidor). Tabela que o
  servidor lê ou grava (backup, push, acessos, relatório) precisa de grant explícito para `service_role`, só do que ele usa
  (migration `permissoes_servidor`, 28/12/2026: antes disso push, acessos e backup nunca tinham funcionado em produção).
- Dados reais de alunos nunca em seeds, testes ou logs.
- Datas exibidas em dd/mm/aaaa, fuso America/Sao_Paulo. CPF salvo só com números.

## Google Drive (fases 2 e 3, apenas referência)
- Conta Gmail da escola via OAuth, escopo `drive.file`, app publicado "Em produção".
- Com `drive.file` o app só enxerga o que criou: ele mesmo cria a pasta `ALUNOS`.
- Subpasta por aluno: `matricula_numero - Nome Completo` (ex.: `0002 - João da Silva`; invertido em 29/12/2026, a pedido do usuário), com `ficha.pdf` e documentos.
- Upload por sessão resumível criada no servidor; o navegador envia direto ao Drive.
- Falha no Drive não desfaz o cadastro: `pasta_status = 'erro'` e permitir repetir.

## Variáveis de ambiente
```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
SUPABASE_SECRET_KEY=
# Fase 2
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_REFRESH_TOKEN=
GOOGLE_DRIVE_ROOT_FOLDER_ID=
# Fase 3 (cifra da senha da plataforma; sem ela as senhas salvas ficam ilegíveis)
PLATAFORMA_CHAVE=
# Fase 6 (node --env-file=.env.local scripts/push-configurar.mjs; o segredo vai também para o Vault)
NEXT_PUBLIC_VAPID_PUBLIC_KEY=
VAPID_PRIVATE_KEY=
PUSH_CRON_SEGREDO=
# Etapa 3 da expansão (node scripts/asaas-configurar.mjs)
ASAAS_API_KEY=
ASAAS_WEBHOOK_TOKEN=
```

## Fase 1: base, schema e login (concluída)

### Tarefas
1. Criar o projeto Next.js, `.env.example` e `.gitignore`.
2. Criar a migration inicial com o SQL abaixo, sem alterar regras.
3. Gerar os tipos TypeScript do banco.
4. Criar os clientes Supabase (navegador e servidor).
5. Proteger todas as rotas, exceto `/login`, com o mecanismo da versão instalada (`proxy.ts` ou `middleware.ts`). Validar a sessão no servidor.
6. Tela de login (e-mail e senha, e "Entrar com Google") e logout. Sem tela de cadastro.
   O Google só entra em contas já criadas com o mesmo e-mail (cadastros desligados) ou
   vinculadas em Configurações (Google de e-mail diferente; exige "manual linking");
   quem não tem `perfis.ativo` continua sem acesso aos dados.
7. Usuário sem `perfis.ativo` vê "Acesso aguardando liberação".
8. Layout com menu: Alunos, Acompanhamento, Dashboard, Configurações (páginas vazias).

### Passos manuais (avisar o usuário)
- Desligar novos cadastros em Authentication no painel do Supabase.
- Login com Google: criar cliente OAuth "Aplicativo da Web" no Google Cloud (separado do
  cliente do Drive da fase 2) e ativar o provedor Google no Supabase. Cadastrar as URLs
  do app em Authentication → URL Configuration (Site URL e Redirect URLs `/auth/callback`).
- Criar os donos pelo painel e liberar cada um no SQL Editor:
  `update perfis set ativo = true, nome = 'Nome' where id = '<uuid>';`

### Pronto quando
- Visitante é redirecionado para `/login`.
- Usuário inativo não lê nem grava dados (testar pela API, não só pela tela).
- Usuário ativo entra, navega e sai.
- `lint`, checagem de tipos e build passam.

## Fase 2: prova do Drive na conta real (código pronto; autorização pendente)

### Tarefas
1. Páginas públicas: `/login` (página inicial; `/` redireciona para ela desde 24/12/2026) e `/privacidade`
   (Política de Privacidade, contato unidifranco@gmail.com). Usuário logado em `/` vai para `/alunos`.
2. Publicar na Vercel ligada ao GitHub, com as variáveis de ambiente.
3. Script local de autorização (`scripts/`): fluxo OAuth com loopback na conta da escola,
   escopo `drive.file`, `access_type=offline`; grava `GOOGLE_REFRESH_TOKEN` no `.env.local`
   sem exibir. O mesmo script cria a pasta `ALUNOS` e grava `GOOGLE_DRIVE_ROOT_FOLDER_ID`.
4. Biblioteca do Drive só no servidor (`server-only`): renovar token e criar sessão de upload resumível.
5. Em Configurações, teste de upload: o servidor cria a sessão na pasta `ALUNOS` (só usuário ativo)
   e o navegador envia o arquivo direto ao Drive.

### Passos manuais (avisar o usuário)
- Google Cloud: ativar a Google Drive API; em Acesso a dados, adicionar o escopo `drive.file`;
  em Branding, preencher página inicial, privacidade e domínio autorizado; publicar o app.
- Criar cliente OAuth do tipo "App para computador" para o Drive (separado do cliente do login).
- Rodar o script de autorização entrando com unidifranco@gmail.com.
- Copiar as variáveis `GOOGLE_*` para a Vercel.
- Atualizar URLs do login (Google Cloud e Supabase) com o endereço da Vercel.

### Pronto quando
- App do Google "Em produção" com escopo `drive.file`.
- Pasta `ALUNOS` criada pelo app no Drive da escola.
- Um arquivo de teste enviado pelo navegador direto ao Drive, local e na Vercel.
- Credenciais do Google só no `.env.local` e na Vercel, nunca no Git nem no cliente.
- `lint`, checagem de tipos e build passam.

## Fase 3: cadastro e ficha (concluída em 24/12/2026, exceto partes do Drive)

### Decisões (24/12/2026)
- Campos vêm do formulário "Checklist alunos" (Google Forms). Migration `fase3_ficha`.
- Endereço: UF + cidade (lista do IBGE, `servicodados.ibge.gov.br`, código em `cidade_ibge`) + bairro livre.
- Gênero, e-mail, escolaridade, como conheceu e consentimento de marketing: opcionais.
- Documentos chegam por WhatsApp e Frank ou Glores anexam na ficha: entregue = arquivo no Drive (regra mantida).
- Documentos obrigatórios ainda indefinidos: todos começam `obrigatorio = false`, editáveis em Configurações.
- Instituições certificadoras e polos: listas editáveis (iniciais: LA Educação; Cachoeirinha, Zona Sul).
- Período de acesso à plataforma em meses. Campos anuláveis no banco; obrigatoriedade na tela.
- Design aprovado (versão 2): barra branca no topo com logo azul; trilho de ícones azul-marinho (#001780) à
  esquerda, que vira barra inferior no celular; menu secundário branco por página; painéis brancos arredondados
  sobre fundo #E9EFF7; painel de destaque à direita em #0073B4. Títulos em Poppins, texto em Source Sans 3.
  Verde só para concluído/entregue. Cores em `globals.css` (`marinho`, `azul`, `fundo`...). Logos em `public/marca/`.
- Vendedores: lista editável como polos (`vendedores`, `matriculas.vendedor_id`; coluna texto `vendedor` obsoleta).
- Acesso do aluno à plataforma de ensino (opcional, junto da instituição): `plataforma_email` e
  `plataforma_senha_cifrada` (AES-256-GCM no servidor, `src/lib/cripto/plataforma.ts`). Nunca salvar a senha em texto.
- Cadastro grava aluno + matrícula juntos pela função `cadastrar_aluno` (security invoker, RLS vale).
- Registro de atividades (`atividades`): toda inclusão/alteração/exclusão em qualquer tabela, com usuário,
  data, antes e depois. Escrito só por trigger; `atividades` e `historico` são imutáveis (update/delete/truncate
  bloqueados por trigger). Leitura só para usuário ativo.
- Vários cursos por cadastro, com quantidade (ex.: 1 Médio + 1 Técnico, 2 Fundamental): cada unidade é uma
  matrícula; contrato comum copiado para todas; valor por matrícula. Migration `fase3_varios_cursos`.
- Feito: Configurações (listas, documentos obrigatórios, registro de atividades), lista de alunos, cadastro em
  4 etapas, ficha, edição e mudança de situação (`/alunos/[id]/editar`), exclusão com senha.
- Aluno sem foto de perfil: só iniciais (`foto_drive_id` fica sem uso).
- Fotos da entrega do certificado: tabela `fotos_entrega`, arquivos na pasta do aluno no Drive.
- Ficha para impressão em `/alunos/[id]/imprimir` (A4; PDF pelo "Salvar como PDF" do navegador;
  sem a senha da plataforma). O `ficha.pdf` no Drive vem junto com o Drive.
- Drive (24/12/2026): pasta do aluno criada no cadastro (ou no primeiro anexo / botão da ficha) e renomeada quando o nome
  muda; documentos e fotos enviados do navegador direto para a pasta do aluno (o servidor confere que o arquivo está
  na pasta antes de registrar); trocar documento manda o anterior para a lixeira; "conferido" marcado na ficha;
  `ficha.pdf` (pdf-lib, sem a senha da plataforma) regravado em segundo plano a cada alteração (`alunos.ficha_drive_id`,
  migration `fase3_drive_ficha`). Código em `src/lib/drive-aluno.ts` e `src/app/(sistema)/alunos/[id]/drive-actions.ts`.
- Pagamento (24/12/2026, migration `fase3_pagamentos_cep`): tabela `pagamentos`, uma linha por forma (combinado =
  várias linhas; soma confere com o total dos cursos), formas Pix, Dinheiro, Débito, Crédito e Boleto, parcelas de 1 a 12x
  (crédito e boleto), observação livre em `alunos.pagamento_observacao`. Colunas `matriculas.forma_pagamento` e
  `boleto_*` obsoletas. Cadastro pela `cadastrar_aluno(aluno, matricula, pagamentos)`.
- Endereço: CEP opcional (`alunos.cep`) que preenche UF, cidade e bairro pelo ViaCEP; bairros já usados viram sugestão.
- Layout: no computador só o meio rola; cabeçalho, trilho e colunas laterais ficam parados.
- Celular (26/12/2026): barra inferior branca só com ícones; o item ativo sobe num círculo marinho encaixado num recorte
  da barra. Filtros de Alunos e Acompanhamento viram caixas de seleção (sem rolagem lateral). Logo leva para Alunos.
  Configurações no celular: ícones das linhas escondidos; aparecem segurando a linha ou pelo lápis ao lado do "+".
- Cursos Graduação, Pós Graduação e Técnico por Competência; observação livre do aluno (`alunos.observacao`, editada
  na ficha); registro de alterações recolhido no fim da ficha; ficha impressa e `ficha.pdf` cabem em uma página
  (migration `fase3_cursos_observacao`).
- Documentos exigidos por curso (migration `fase3_exigencias_documentos`): tabela `exigencias` (todos os cursos ou
  cursos escolhidos em `exigencia_cursos`), cumprida por qualquer documento de `exigencia_documentos` (ex.: "Documento
  com CPF" = CPF, RG ou CNH; Médio exige comprovante do fundamental). Editável em Configurações. A view `pendencias`
  agora lista exigências (`exigencia_id`); `tipos_documento.obrigatorio` obsoleto. Lógica em `src/lib/exigencias.ts`.
- Curso específico (migration `fase3_cursos_especificos`): `habilitacoes` por curso (ex.: Graduação → Pedagogia; lista
  inicial do site unidifranco.com.br, editável em Configurações) e `matriculas.habilitacao_id` (FK composta garante o
  mesmo curso). Curso com lista exige a escolha no cadastro. Para os dashboards.
- Cadastro em 5 etapas: a etapa Documentos mostra as exigências dos cursos escolhidos; os arquivos vão para o Drive
  logo depois de salvar (`src/lib/drive-cliente.ts`); o que não for anexado fica pendente. Pagamento combinado
  distribui o valor sozinho (a outra forma fica com o que falta).
- Perfil do usuário em `/perfil` (migration `fase3_perfil_usuario`): nome e foto (`perfis.foto_path`, bucket privado
  `avatares`, pasta por usuário, URL assinada) com update só nessas colunas e só na própria linha; e-mail e senha pelo
  Supabase Auth (e-mail muda após o link de confirmação); vínculo do Google saiu de Configurações para cá.
- Instituições (26/12/2026, migration `fase3_instituicao_mediadora_certificadora`): a lista `instituicoes_certificadoras`
  aparece como "Instituições intermediadoras" (nome da tabela mantido; era "mediadoras" até 29/12/2026). Quem certifica vai em `matriculas.instituicao_certificadora`,
  texto livre preenchido na entrega do certificado, na edição da matrícula; fora do dashboard.
- Como conheceu (26/12/2026, migration `fase3_origens_como_conheceu`): lista editável `origens` (como vendedores) e
  `alunos.origem_id`; texto `como_conheceu` obsoleto. Gênero e como conheceu obrigatórios na tela (métricas); os campos
  opcionais saíram de "Mais informações" e ficam junto dos demais. Sem o "aceita novidades": o aceite vem nos documentos
  anexados (`consentimento_marketing_em` fica sem uso).
- Entrega do certificado (26/12/2026, migration `fase3_entrega_certificado_termo`): `fotos_entrega.tipo` = foto (aluno com
  o certificado), certificado ou termo (autorização de uso de imagem nas redes); todos aceitam imagem ou PDF. Sem termo
  e com fotos, a ficha avisa para não divulgar.
- Listas de Configurações (26/12/2026, migration `fase3_listas_excluir`): sem "desativar"; excluir com confirmação. Item
  usado em ficha (matrícula, aluno, documento ou exigência) não sai e a tela diz onde é usado; o banco também barra (FK).
  Exigências também se excluem. Opção "Sem informação" em Como conheceu, para cadastros antigos.

- Ajustes de 26/12/2026 (a pedido do usuário): documento aceita vários arquivos (ex.: frente e verso; cada envio é uma
  linha em `documentos`, nada é trocado; "Conferido" vale para todos os arquivos do documento). Contrato e Declaração de
  reserva de vaga são tipos fixos (`tipos_documento.papel`, não saem nem mudam de papel; migration `contrato_reserva_vaga`):
  ícones na coluna azul da ficha, abaixo da matrícula (verde anexado, vermelho contrato faltando, cinza reserva faltando;
  tocar anexa direto no Drive). Contrato é exigência de todos os cursos (fica pendente). Campo escolaridade saiu das telas
  (coluna `alunos.escolaridade` obsoleta).

## Fase 4: acompanhamento (concluída em 24/12/2026)

### Tarefas
1. Tela `/acompanhamento`: uma lista do que precisa de ação, por matrícula ativa (não cancelada/trancada):
   documentos pendentes; liberar login; acesso à plataforma acabando (30 dias); prazo máximo vencido ou em
   30 dias; prazo mínimo atingido (pode concluir); certificado a solicitar; aguardando certificado; pronto
   para entregar.
2. Filtros por tipo de pendência e por polo; cada item leva à ficha.
3. Ações rápidas com data de hoje (liberar login → em curso; concluir; certificado solicitado/chegou/
   entregue), sempre pelas regras do banco e registradas no histórico.

### Pronto quando
- Cada tipo de pendência aparece e some quando resolvido.
- Ações rápidas respeitam as regras de datas e situação.
- `lint`, checagem de tipos e build passam.

### Verificação (24/12/2026)
- `npm test` (`testes/acompanhamento.test.mjs`, dados fictícios): cada tipo aparece e some quando resolvido.
- `testes/notificacoes.test.mjs` (26/12/2026): datas do aniversário (`src/lib/aniversario.ts`, 3 dias aberto, 29/02, virada
  do ano, só depois do cadastro) e o início de cada aviso do acompanhamento.
- Teste no banco desfeito ao final: pendências de documento somem ao anexar; conclusão antes do início, concluído
  sem data, certificado chegando antes de solicitado e retirada sem a situação certa são barrados; histórico registra
  cada ação com o usuário.

### Notificações do sino e Registros (26/12/2026, a pedido do usuário; não é o Web Push da fase 6)
- Tipos em `src/lib/notificacoes.ts`: aniversário do aluno (matrícula não cancelada; 29/02 vira 28/02) + os tipos do
  Acompanhamento. Cada usuário escolhe os seus em `/notificacoes` (`notificacao_preferencias`; sem escolha = padrão do tipo).
- Balão ao lado do sino com o resumo do aviso ainda não visto (vistos guardados no navegador, por usuário).
- Ao abrir o aviso: WhatsApp com mensagem pronta (wa.me) e "Feito".
- Aniversário (26/12/2026): botão verde de WhatsApp ao lado do aviso no sino. Envia pelo WhatsApp aberto no aparelho
  (o da escola é (51) 99011-1111; sem API da Meta, decisão do usuário). O wa.me só leva texto: a imagem
  `public/whatsapp/aniversario.png` é copiada antes de abrir a conversa (colar e enviar); se o navegador não deixar
  copiar, ela é baixada para anexar pelo clipe. No celular (decisão de 26/12/2026), o botão abre o "Compartilhar" com a imagem anexada e o
  texto (a pessoa escolhe WhatsApp e o aluno; o texto também fica copiado). Link por api.whatsapp.com (o wa.me estragava emojis). Sem mensagem de instrução depois de enviar. Ações do aviso só com ícones (WhatsApp, Feito, Abrir ficha); atalhos Acompanhamento, Registros e Configurar como ícones no topo do painel. Ícone oficial do WhatsApp em `public/icones/whatsapp.png` (`src/components/icone-whatsapp.tsx`) onde o WhatsApp aparece. No celular o balão fica abaixo do sino e o cabeçalho fica fixo no topo (branco também atrás da barra de status). Código em `src/lib/whatsapp-imagem.ts` e `src/components/sino.tsx`.
  Texto da mensagem de aniversário escolhido pelo usuário (`ANIVERSARIO` em `src/lib/notificacoes.ts`), igual mesmo com atraso. Feito vai para `tarefas_feitas` (só inclusão; some
  só com o aluno, por cascade) e aparece em `/registros`. Migration `fase4_notificacoes_tarefas`.
- Registros (26/12/2026): planilha com todas as notificações (abertas, de todos os tipos, e feitas), da mais nova para a
  mais antiga pelo dia em que começaram (`tarefas_feitas.aviso_desde`, migration `fase4_tarefas_aviso_desde`). Status:
  nova (hoje), atrasada há X dias ou feita (quando e por quem). Busca por nome e filtros de tipo e status nas colunas.
  Dentro do dia, pelo horário (01/01/2027, `src/lib/registros-ordem.ts`): a hora vem do histórico ou da criação do lembrete e aparece embaixo da data;
  aviso do calendário (aniversário, prazo) ou data lançada em outro dia não tem hora e fica no fim do dia.
- Atrasos (26/12/2026): aviso aberto conta dias desde que começou. Aniversário fica no sino até 3 dias depois
  (`ANIVERSARIO_DIAS_ABERTO`, só aniversários depois do cadastro do aluno) e então vira "Não feito" em Registros; os
  outros tipos ficam até serem resolvidos ou feitos. Aniversários sempre no topo do sino (29/12/2026), logo abaixo os lembretes; depois os atrasados, em vermelho; o balão volta a cada dia de
  atraso (visto guardado com o número de dias).

## Fase 5: dashboards (concluída em 26/12/2026)

### Decisões (24/12/2026)
- Só números agregados, calculados no banco por `painel_dashboard(de, ate, polo)` (security invoker, RLS vale;
  migration `fase5_dashboard`). Nenhum nome, CPF ou contato sai da função.
- Grupos escolhidos: alunos por situação; matrículas por curso e curso específico; vendas e faturamento (por mês,
  vendedor, polo e forma de pagamento); perfil e origem (como conheceu, cidade, faixa de idade, gênero).
- Período pela data de início do contrato (12 meses, este ano, ano passado, tudo) e filtro por polo. Canceladas ficam
  fora dos totais e aparecem só na contagem por situação.
- Gráficos em uma cor (azul da marca), sem segundo eixo; rankings com mais de 8 itens juntam o resto em "Outros".

### Pronto quando
- Cada número confere com os dados (teste com dados fictícios desfeito ao final).
- Usuário inativo recebe tudo zerado.
- `lint`, checagem de tipos e build passam.

## Fase 6: notificações Web Push (iniciada em 26/12/2026)

### Decisões (26/12/2026)
- Web Push padrão (VAPID) com `web-push` no servidor; sem Firebase. O PDF `docs/arquitetura-notificacoes-web-push.pdf`
  foi só referência: escopo reduzido para 2–3 usuários.
- Sistema instalável (manifest); service worker fixo em `public/sw.js`, só recebe o push e abre o sistema (sem cache).
- Cada usuário ativa em cada aparelho, em `/notificacoes` (celular e computador; iPhone só com o app na Tela de Início).
- Um resumo diário às 9h (Brasília) com números (novos e atrasados), sem nome de aluno; só tipos escolhidos para o
  sino; sem nada para ver, não envia. Agendado pelo Supabase (pg_cron + pg_net) chamando rota da Vercel protegida por
  `PUSH_CRON_SEGREDO` (guardado no Vault do Supabase e na Vercel). Um envio por usuário por dia (`push_envios`).
- Variáveis: `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `PUSH_CRON_SEGREDO` (geradas por script em `scripts/`).
- Feito (26/12/2026): migrations `fase6_push` (`push_inscricoes` com RLS só das próprias linhas; `push_envios` só leitura
  para o dono, escrita pelo servidor; índice único de um resumo por dia) e `fase6_push_agendamento` (pg_cron
  `push-resumo-diario` às 12h UTC; `definir_segredo_push` só para service_role). Código: `src/lib/push.ts`,
  `src/lib/supabase/admin.ts` (chave secreta, só servidor), `src/app/api/push/resumo/route.ts`, `public/sw.js`,
  `src/app/manifest.ts`, ícones em `public/icones/`, quadro "Notificações no aparelho" em `/notificacoes`.
- Lista de aparelhos visível para toda a equipe, com o nome de quem ativou; incluir e remover só os próprios. As
  chaves dos aparelhos (p256dh, auth) não são lidas pela API (grant por coluna), só pelo servidor
  (migration `fase6_push_lista_equipe`). `SUPABASE_SECRET_KEY` também precisa estar na Vercel.
- 26/12/2026: script rodado, variáveis na Vercel, iPhone ativado. Falta: teste chegando em cada aparelho e o 1º resumo das 9h.

### Pronto quando
- "Enviar teste" chega no computador, no Android e no iPhone instalado.
- O resumo das 9h chega uma vez só, mesmo com a rota chamada duas vezes; quem não tem nada não recebe.
- Usuário não vê nem apaga aparelhos de outro; a rota recusa chamada sem o segredo.
- `lint`, checagem de tipos e build passam.

## Fase 7: aluno que volta e backup (concluída em 26/12/2026; falta o teste do usuário)

### Decisões (26/12/2026)
- Sem importação em lote: os alunos antigos estão no papel e entram pelo cadastro normal, como os novos.
- Mesmo CPF no cadastro: o aviso oferece "Sim, mesclar". Os dados pessoais do aluno são puxados para a tela (podem
  ser corrigidos); cursos, pagamentos, documentos e histórico antigos continuam salvos; entram só as novas matrículas e
  os novos pagamentos. Observações novas entram depois das antigas. Função `adicionar_matriculas(alvo, aluno, matricula,
  pagamentos)` (security invoker; confere que o CPF é do aluno escolhido; migration `fase7_mesclar_aluno`). Documentos
  que já estão na ficha aparecem como entregues na etapa Documentos.
- Backup semanal no Drive da escola: planilha (.xlsx, uma aba por tabela) na pasta `BACKUP`, guardando as últimas 12;
  senha da plataforma continua cifrada. Agendado pelo Supabase (pg_cron `backup-semanal`, domingo 6h UTC = 3h de
  Brasília) chamando `/api/backup`, protegida pelo mesmo `PUSH_CRON_SEGREDO` do resumo das 9h. Fora do backup: tabelas do
  Web Push e o próprio registro. Planilha gerada sem biblioteca (`src/lib/xlsx.ts`; exceljs recusado por dependências
  vulneráveis), backup em `src/lib/backup.ts`. Cada cópia fica em `backups` (leitura para usuário ativo, escrita só pelo
  servidor; migration `fase7_backup`). Em Configurações, ícone "Backup": últimas cópias e "Fazer backup agora" (1 a cada
  10 minutos).
- Treinamento passa a ser o tour da Fase 8.

### Pronto quando
- Cadastro com CPF existente mescla: nada do que existia some; o novo curso e o pagamento aparecem na ficha.
- CPF diferente do aluno escolhido é barrado pelo banco.
- Backup chega à pasta `BACKUP` com todas as tabelas, sem a senha da plataforma em texto, e só as 12 últimas ficam.
- `lint`, checagem de tipos e build passam.

## Novo aluno e segurança (27/12/2026, a pedido do usuário)
- Aviso "Novo aluno" (`novo_aluno` em `src/lib/notificacoes.ts`): desligado para todos no início (`padrao: false`; alunos
  antigos ainda sendo cadastrados), cada um liga em /notificacoes. Vem do histórico (INSERT em alunos), fica 3 dias no sino,
  nunca atrasado, e não aparece para quem cadastrou. Push na hora para os outros que ligaram (sem nome do aluno;
  `src/lib/push-eventos.ts`). Mesclagem não avisa.
- Acessos: cada login (senha ou Google; o vínculo do Google no Perfil não conta) grava `acessos` (aparelho, cidade, IP;
  90 dias; cada um lê só os seus) e manda push "Novo acesso à sua conta" para os aparelhos da própria conta. Lista
  "Últimos acessos" em /perfil.
- Senha de exclusão: 5 erros em 15 minutos bloqueiam (`privado.tentativas_exclusao`); `excluir_aluno` agora devolve jsonb
  (`ok`, `erro`, `restantes`, `pasta`).
- Cabeçalhos de segurança em todas as páginas (`next.config.ts`: X-Frame-Options, nosniff, Referrer-Policy,
  Permissions-Policy, CSP frame-ancestors/base-uri/form-action/object-src) e sem X-Powered-By.
- `tocar_atualizado_em` sem EXECUTE para anon/authenticated. Migration `seguranca_acessos_novo_aluno`.
- Verificado em 27/12/2026: npm audit sem vulnerabilidades; nenhuma chave no histórico do Git; advisors só com os itens
  intencionais (`excluir_aluno`/`usuario_ativo` security definer, tabelas de `privado` sem policy, senha vazada só no Pro).

## Ajustes de 27/12/2026 (a pedido do usuário)
- Como conheceu em dois níveis (migration `origens_subtopicos`): tópico obrigatório (`origens.pai_id` nulo: Rede social,
  Placas, Indicação, Já foi aluno, Sem informação) e opção opcional dentro dele (`alunos.origem_detalhe_id`, FK composta
  garante o mesmo tópico; um nível só, por trigger). Tópico com `pede_nome` (Indicação) abre "Nome de quem indicou"
  (`alunos.origem_indicacao`). Configurações: tópicos na lista e "Opções de cada tópico" em abas. Dashboard ganhou o ranking
  das opções (migration `dashboard_origem_detalhe`). Embed de origens a partir de alunos precisa do nome da FK.
  "Panfleto ou cartaz" saiu (sem uso). Campo em `src/components/campo-como-conheceu.tsx`, leitura em `src/lib/como-conheceu.ts`.
- Ficha, documentos: sem "Conferido" (a coluna `status = conferido` fica sem uso); ações só com ícone e balão (olho = ver,
  seta = enviar arquivo, certinho verde = entregue com a data no balão; `src/components/dica.tsx`).
- Coluna azul da ficha: ícone de conversa ao lado do WhatsApp abre o chat do aluno (sem texto).
- Rodapé da ficha impressa e do ficha.pdf: Instagram @unidifranco · www.unidifranco.com.br · facebook.com/unidifranco.
- Aniversário no computador também usa o "Compartilhar" (Chrome/Edge no Windows, Safari no Mac; o WhatsApp instalado
  aparece na lista). Sem suporte (ex.: Firefox), continua copiar e colar.
- Dashboard: quantidade ao passar o mouse vira balão dentro do cartão (não cria rolagem lateral).
- Datas: campo próprio (`src/components/campo-data.tsx`) no lugar do calendário do navegador: digita dd/mm/aaaa com máscara
  ou escolhe no calendário (mês e ano em listas); envia aaaa-mm-dd. Ficha: pasta do Drive, ficha.pdf e envios da entrega
  do certificado só com ícones; botões do aviso no sino menores.
- Lista de alunos no celular em cartões (tabela só no computador). Ícone discreto de exportar para Excel em Alunos e
  Acompanhamento (mesmos filtros da tela; rotas `/alunos/exportar` e `/acompanhamento/exportar`, `src/lib/xlsx.ts`).
- Lixeira ao lado de cada arquivo (documentos e entrega do certificado): apaga a linha (delete liberado em `documentos` e
  `fotos_entrega`, migration `remover_arquivo_enviado`; fica em atividades) e manda o arquivo para a lixeira do Drive.

## Melhorias escolhidas em 27/12/2026 (ordem: A 15, 18, 14, 13 · B 10, 11, 7, 8 · C 1, 2, 3 · D 12)
- Interessados (C1) não entram nos números de matrícula: são contatos em outra aba. Lembretes (B7) visíveis para a equipe.
- Etapa A feita: Acompanhamento com uma linha por aluno; aviso curto "Salvo" (`src/components/avisos-tela.tsx`, `avisar()`) e
  esqueletos de carregamento (`src/components/esqueleto.tsx`); ficha em abas (`?aba=resumo|cursos|documentos|entrega|historico`;
  no celular um cabeçalho azul curto no topo); linha do tempo da matrícula em 6 etapas com o botão da etapa atual
  (`alunos/[id]/linha-do-tempo.tsx`, mesmas ações rápidas do Acompanhamento).
- Etapa B feita: câmera no celular ao lado da seta de envio (fotos viram um PDF no aparelho, `src/lib/fotos-para-pdf.ts`);
  rascunho do cadastro no aparelho (localStorage, 7 dias, sem arquivos nem senha da plataforma; aviso Continuar/Descartar);
  lembretes (tabela `lembretes`, migration `lembretes`: equipe lê e marca feito, só o autor apaga enquanto aberto; tipo
  "lembrete" no sino, criado pelo "+" do sino ou na ficha; feitos em Registros); Galeria de formandos em `/alunos/galeria`
  (só fotos de quem tem termo; imagens servidas pelo servidor em `/alunos/galeria/arquivo/[id]`, conferindo RLS).
- Menu (pedido de 27/12/2026): abaixo de Registros vêm Galeria de formandos, Interessados, Ex-alunos e Indicações. No celular
  (28/12/2026) a barra tem Alunos, Acompanhamento, Dashboard, Interessados e "Mais", que abre um painel com Ex-alunos,
  Indicações, Galeria, Registros, Notificações e Configurações (`BarraCelular` em `src/components/menu-lateral.tsx`).
  No computador (28/12/2026) o menu não rola: Configurações, Notificações e Sair ficam só com ícones no rodapé (recolhido, um
  abaixo do outro; aberto, lado a lado com o nome no balão acima) e a altura dos itens acompanha a tela.
- Etapa C feita (migration `interessados_ex_alunos_indicacoes`): `/interessados` (tabela `interessados`: equipe lê e altera,
  situação novo/conversa/matriculou/desistiu, "falar de novo em" vira aviso `interessado` no sino com WhatsApp; Feito tira a data;
  "Matricular" abre `/alunos/novo?interessado=` preenchido e, ao salvar, liga `aluno_id`); `/ex-alunos` (concluiu e não começou o
  próximo nível; `ex_alunos_contatos` só inclusão, esconde 90 dias; "Virou interessado" cria interessado com `ex_aluno_id`);
  `/indicacoes` (`alunos.indicado_por_id`, escolhido na lista em "Nome de quem indicou"; texto antigo listado à parte; ficha mostra
  "Indicado por" e "Indicou N alunos"). Ranking de quem indicou fica na tela Indicações, não no Dashboard (Dashboard só com números,
  sem nomes, decisão da Fase 5).
- Etapa D feita (migration `relatorio_mensal`): relatório do mês em PDF só com números (`src/lib/relatorio-mensal.ts`, pdf-lib;
  mesmos números de `painel_dashboard` + concluídos, certificados entregues e interessados do mês). pg_cron `relatorio-mensal` no
  dia 1º às 12h UTC (9h de Brasília) chama `/api/relatorio` (mesmo `PUSH_CRON_SEGREDO`): gera o do mês anterior, grava na pasta
  `RELATÓRIOS` do Drive, registra em `relatorios` (um certo por mês) e manda push "Relatório do mês pronto". No Dashboard,
  "Relatório PDF" com escolha do mês gera na hora (`/dashboard/relatorio?mes=aaaa-mm`, sessão do usuário, RLS vale).
- Ajustes de 28/12/2026: ícone do app com o chapéu maior; abas da ficha em 5 colunas no celular ("Docs"); valor das colunas do Dashboard centralizado na barra. Lista de alunos com "Ordenar por" (matrícula mais nova/antiga, nome A-Z/Z-A,
  polo, situação, prazo máximo; `?ordem=`, vale também para o Excel).
- Ajustes de 29/12/2026: no cartão azul da ficha só o Contrato, numa linha como os outros dados (ícone verde anexado / vermelho
  faltando, toque anexa); Reserva de vaga fica só na aba Documentos. Situação da matrícula não se escolhe (pedido
  de 29/12/2026): na edição só "Segue as datas", "Trancado" ou "Cancelado"; fora isso sai das datas (liberação do login → em
  curso, conclusão → concluído, retirada → certificado retirado). Datas de etapa nunca depois de hoje (cadastro e edição).
  Cadastro: ao salvar abre a ficha na hora e os documentos vão ao Drive em segundo plano (`src/components/envios-fundo.tsx`,
  montado no layout; cartão com andamento e falhas; o navegador pergunta antes de fechar a aba no meio do envio).
  Senha da plataforma do aluno (ficha e edição): ver ou trocar exige a senha de acesso de quem está usando
  (`src/components/pedir-senha-acesso.tsx`; conferida no servidor por `src/lib/auth/conferir-senha.ts`, cliente sem cookies e sessão
  encerrada; não conta como acesso). Revelar devolve uma liberação assinada (10 min, matrícula + usuário) que o salvar exige para
  trocar a senha. Conta só com Google precisa criar senha no Perfil. Sem "remover a senha".
  Campos de senha dentro do sistema (senha da plataforma, confirmação, senha de exclusão) são texto com pontinhos
  (`CampoSenha semSalvar` / `propsSemSalvar`): o navegador não oferece salvar. Login e troca da própria senha no Perfil continuam senha normal.
  Ficha, documentos entregues: só o certinho verde à vista (no fim da linha); ver, lixeira e enviar mais um aparecem ao passar
  o mouse ou, no celular, ao tocar na linha.
  Acesso à plataforma aceita 0 meses (prova única, sem plataforma; migration `plataforma_meses_zero`): ficha mostra "Sem acesso" e o
  Acompanhamento não pede "Liberar login" para essas matrículas.
  Prova única (migration `prova_unica`): instituição marca "Acesso à plataforma" e/ou "Somente prova única"
  (`tem_plataforma`, `tem_prova_unica`, ao menos uma; caixas de marcar em cada linha de Configurações). No cadastro e na edição da matrícula,
  com uma modalidade ela vem direto; com as duas, escolhe-se (`src/components/modalidade.tsx`). Prova única
  (`matriculas.prova_unica`) não tem login, meses, prazos nem e-mail/senha da plataforma (o banco barra); só "Data da prova"
  (`data_prova`) com o formato de "Provas" ao lado, bloqueado. Passar uma matrícula com senha salva para prova única exige a
  senha de acesso. Com a data da prova marcada, a matrícula passa a "em curso" (como a liberação do login). Em Alunos, contador "X alunos sem data de prova" (leva ao Acompanhamento). Sem data da prova, a matrícula fica pendente (aviso `data_prova`, "Marcar data da prova"; ficha mostra "Pendente"). Aviso `prova_proxima` (Acompanhamento e sino): de 7 dias antes até o dia da prova, com WhatsApp pronto
  ("Passando para lembrar sobre sua prova no dia ..., no formato ..."); prova remarcada gera aviso novo (data na chave).
  Na linha do tempo, a etapa "Login liberado" vira "Prova".
  Alunos: na coluna "Prazo máx.", aluno só de prova única mostra "Prova dd/mm/aaaa" ou "Prova sem data" (também no Excel).
  Indicações: uma lista só (aluno escolhido na lista e nome só escrito), sem filtro de período, com "Ordenar por" (mais/menos
  indicações, nome A-Z/Z-A, indicação mais recente; `?ordem=`). Cada linha com o nome de quem indicou em destaque e, à direita, o número de alunos que citam a pessoa; tocar
  no número abre as matrículas desses alunos (número, nome, curso, situação; `indicacoes/linha.tsx`).
  Nome do aluno no padrão "João da Silva" (`formatarNome` em `src/lib/formatos.ts`: ligações da/de/do/das/dos/e em minúsculas),
  ao sair do campo no cadastro e na edição e sempre no servidor.
  Dashboard: cartão "Bairros" (bairro · cidade/UF, contagem de alunos, mesmo período e polo; grafia unificada no banco, números romanos em maiúsculas como "Morada do Vale II"; no máximo 8 linhas, o resto em "Outros";
  migrations `dashboard_bairros` e `dashboard_bairros_romanos`), para orientar o tráfego pago; também no relatório PDF do mês.
  PDF acima de 3 MB é reduzido no aparelho antes de ir ao Drive (`src/lib/reduzir-pdf.ts`, pdfjs-dist + pdf-lib: cada página
  vira JPEG 80% com lado maior até 1800 px; falhou ou não ficou bem menor, vai o original). Vale para cadastro, ficha, contrato e
  entrega do certificado. Envios da ficha também vão em segundo plano, no cartão do canto (`enviarEmSegundoPlano`); a câmera
  continua no próprio aviso. Os 5 PDFs grandes que já estavam no Drive foram comprimidos em 29/12/2026 (nova versão do
  mesmo arquivo; Drive de 74,8 MB para 18 MB).
  Android: links de WhatsApp do sistema abrem no WhatsApp Business (link de intent do Chrome com o pacote `com.whatsapp.w4b`;
  sem o Business, abre o WhatsApp comum). Um ouvinte no layout (`src/components/whatsapp-android.tsx`, `src/lib/whatsapp-business.ts`).
  iPhone e computador seguem com o link normal (não há como escolher o app). O Compartilhar do aniversário continua com a escolha do app.
  Acesso à plataforma: "Acesso à plataforma (meses)" vem com 6 e os prazos mínimo e máximo vêm com +3 e +6 meses da liberação do
  login (`src/lib/prazos.ts`, dia que não existe vira o último do mês; `src/components/prazos-plataforma.tsx`, no cadastro e na edição).
  Prazo mudado à mão não é recalculado. "Liberar login" de um clique preenche os prazos que estiverem vazios.
  Tela aberta desde antes de uma publicação: `deploymentId` = id da publicação na Vercel (`next.config.ts`; o commit fazia o Redeploy falhar) faz a próxima troca de página recarregar
  sozinha; envio que falha por isso ("Server Action ... was not found") mostra "O sistema foi atualizado..." e, na câmera, o botão
  "Recarregar a página" (`src/lib/versao.ts`).
  Cartão do Contrato no celular: tocar abre a câmera de várias páginas (um PDF só, como nos documentos); a seta ao lado escolhe
  um arquivo pronto. No computador o clique escolhe o arquivo (`FotografarDocumento` com `gatilho`).
  Alunos, coluna "Prazo máx.": curso já concluído ou com certificado retirado mostra o prazo em cinza, só como informação
  (fora do vermelho de prazo perto e da ordem por prazo; também no Excel).
  Situações na tela (enum mantido): `concluido` aparece como "Retirar certificado" (roxo) e `certificado_retirado` como "Concluído"
  (verde), em toda a tela, filtros e Dashboard. Alunos: "certificados para retirar" em roxo, contando todo aluno "Retirar certificado" (concluiu e não retirou, com ou sem o certificado solicitado/chegado), e novo contador "alunos concluídos".
  Cadastro: depois de salvar, o formulário só é limpo quando a tela de cadastro sai de vista (antes aparecia vazio por alguns
  segundos enquanto a ficha carregava; o botão fica em "Salvando…" até a ficha abrir).
  Ficha, aba Documentos: sem repetição. "Faltam para os cursos" lista só as exigências pendentes (tudo entregue: "Todos os documentos
  exigidos foram entregues."); nos entregues, o documento que cumpre uma exigência de outro nome mostra "Conta para: ..." (ex.: Histórico
  escolar → Comprovante do ensino fundamental).
  Ficha, ações nesta ordem: Editar informações (`/alunos/[id]/editar`: dados pessoais, dados de cada curso e pagamento), Atualizar
  situação (`?parte=situacao`: Trancado/Cancelado, liberação do login ou data da prova, conclusão, certificado e instituição
  certificadora), WhatsApp, Pasta no Drive, Imprimir / PDF. O formulário da matrícula é um só; a outra parte fica escondida e
  vai junto ao salvar (nada se perde).
  A entrega do certificado (fotos, certificado e termo) saiu da aba "Entrega" da ficha e fica no fim de "Atualizar situação"
  (`alunos/[id]/entrega.tsx`); a Galeria leva para lá. Ícone de "Atualizar situação": medalha com certinho.
  Retirada agendada (migration `retirada_agendada`): `matriculas.retirada_agendada`, em "Atualizar situação" (pode ser no futuro; a data
  real continua em `data_retirada_certificado`). Aviso `retirada_agendada` no Acompanhamento e no sino de 7 dias antes até o dia
  ("Daqui N dias, pré-agendou para retirar o certificado"); com retirada agendada de hoje em diante, o "Certificado para entregar" não aparece.
  Ficha mostra "Retirada agendada" e a linha do tempo "Agendada para ...".
  Importação da planilha de matrículas (decisão do usuário de 29/12/2026, exceção ao "sem importação em lote"): 82 alunos novos
  (0032 a 0113, por data de matrícula); CPFs já cadastrados e linhas "Rejeitado" ficaram fora. Contrato = matriculado em; liberação
  = +2 dias; 6 meses e prazos +3/+6; LA Educação; observação "Informar os valores"; histórico em nome de Eduardo Delazeri.
  Busca de Alunos: até 4 dígitos (ex.: 0040) procura só o nº da matrícula; com 5 ou mais, também dentro do CPF.
  Acesso às plataformas (`/plataformas`, menu abaixo de Indicações; no celular em "Mais"; migration `plataformas_acesso`): tabela
  `plataformas` (nome, link, e-mail, senha cifrada com a mesma `PLATAFORMA_CHAVE`, dois fatores, observação, foto no bucket privado
  `plataformas`, URL assinada). Equipe ativa vê e altera tudo. Sem pedir a senha de acesso (pedido de 29/12/2026, só nesta tela; a
  senha do aluno continua pedindo): o servidor decifra e a senha aparece em pontinhos com o olho para ver/esconder e copiar; trocar é
  editar o campo e salvar (em branco = sem senha). Entra no backup.
  Contato do suporte (migration `plataformas_suporte`): `suporte_email` e/ou `suporte_whatsapp` (só números; 10 ou 11 dígitos ganham o 55);
  ícones de WhatsApp e e-mail no canto do cartão, ao lado do lápis.
  Documentos do aluno (cadastro, ficha e Contrato) aceitam também Word (.doc, .docx), enviado como está (sem redução); a entrega do
  certificado continua só PDF ou imagem. Tipos em `src/lib/tipos-arquivo.ts` (sem tipo informado pelo navegador, vale a extensão).
  Configurações: Polos, Vendedores, Como conheceu e Instituições sempre em 2x2 no computador (antes viravam 4 numa linha em telas largas).
  Alunos: coluna "Instituição" (intermediadora) entre Aluno e Curso; também no cartão do celular e no Excel.
  Situação "Abandono" (migrations `situacao_abandono` e `pendencias_sem_abandono`; enum `abandono`): em Atualizar situação ao lado de
  Trancado e Cancelado. Conta como trancado (decisão do usuário de 29/12/2026): fica nos totais do Dashboard e no aniversário; sai do
  Acompanhamento, dos prazos e das pendências de documento. Selo laranja "Abandono".
  Cadastro, "Preencher pelo contrato" (pedido de 30/12/2026, sem IA; ícone de enviar ao lado do título "Dados do aluno"): anexar o contrato em PDF ou Word (.docx) com texto lê no próprio
  aparelho nome, nascimento, CPF, WhatsApp, e-mail, endereço/CEP, curso, prova única, meses, provas, instituição, valor, forma e parcelas,
  vencimento e data do contrato, e preenche o cadastro como um rascunho (confere-se antes de salvar; gênero, como conheceu, polo e vendedor
  ficam para escolher). O arquivo já fica anexado como Contrato. Escaneado, foto ou .doc antigo não têm texto: só anexa e avisa.
  Lê os dois modelos da escola (o atual e o antigo, com "NOME COMPLETO:", "EJA REGULAR 6 MESES" e cidade sem UF, que o CEP completa).
  Leitura por padrões em `src/lib/contrato-ler.ts`; texto do PDF (pdfjs) e do .docx (zip lido à mão) em
  `src/lib/contrato-texto.ts`; teste com contrato fictício em `testes/contrato.test.mjs`.
  Campo de data (30/12/2026): não aceita data que não existe; o dígito que formaria dia 32, mês 13, 31/04, 29/02 fora do bissexto ou
  ano antes de 1900 é recusado na digitação com o aviso "Essa data não existe."; antes/depois do limite (ex.: depois de hoje) também avisa em vermelho.
  Arrastar arquivos (30/12/2026, `src/components/soltar-arquivos.tsx`): no cadastro, soltar o contrato sobre o formulário da etapa 1 preenche
  como o ícone; na etapa Documentos e na ficha (linhas de documento e cartão do Contrato) soltar o arquivo na linha anexa/envia (exigência
  de vários documentos na ficha só pela escolha). Soltar fora da área não abre o arquivo na aba.
  Dashboard no celular (31/12/2026): gráficos por mês com muitos meses ("Tudo") não alargam mais a tela; nomes dos meses sem ocupar
  largura, no máximo 6 no celular e 12 no computador.
  Dashboard, Ticket médio (31/12/2026): média só das matrículas com valor preenchido (as sem valor ficam fora); "por matrícula com valor"
  e, ao passar o mouse (no celular, tocar), quantas entraram na conta e quantas estão sem valor.
  Dashboard abre em "Tudo" (31/12/2026; antes "Últimos 12 meses"); os outros períodos vão no endereço (`?periodo=`).
  Barra do celular (31/12/2026): além do toque, segurar e arrastar o dedo para o lado leva o círculo junto (ícone da aba sob o dedo,
  vibração leve no Android); ao soltar abre aquela tela (em "Mais", o painel).
  Nivelamento: a caixa é "Precisa fazer nivelamento" (era "Fez nivelamento"; coluna `nivelamento` mantida, nenhuma marcada na troca).
  Cadastro, etapa Documentos: só ícones (seta = anexar ou mais um arquivo, lixeira = tirar, certinho verde = anexado, com os
  nomes dos arquivos no balão); sem nomes de arquivo, "Anexar" e "Tirar" na linha.

## Expansão: comercial, financeiro e integrações (plano aprovado em 31/12/2026)
- Etapas: 1 busca e menu; 2 despesas e recebimentos; 3 Asaas (boletos); 4 CRM em Interessados; 5 cross-sell; 6 métricas (CAC, LTV...);
  7 Assine Mais; 8 Meta. Cada etapa só começa com o pedido do usuário.
- WhatsApp: segue sem API da Meta (opção A, custo zero): botão abre a conversa e o lead é cadastrado à mão.
- Assine Mais: API em `https://app.assinemais.com/api/rest/`, cabeçalho `api-key` (chave vale até 1 ano); tem conta de testes. O aviso
  (webhook) não tem assinatura documentada: antes de dar baixa, consultar a API. Falta confirmar se o plano de R$ 32 inclui API.
- Etapa 1 feita (31/12/2026): busca sem acento e por palavras soltas ("joao silva" acha "João da Silva") em Alunos, Registros e
  "Nome de quem indicou" (`src/lib/busca.ts`). Menu em grupos (`src/components/menu-itens.ts`): Alunos (lista, galeria, plataformas),
  Acompanhamento (pendências, registros), Comercial (interessados, ex-alunos, indicações) e Dashboard; o Financeiro entra na etapa 2.
  Computador: recolhido, as telas aparecem num quadro ao lado do ícone; aberto, o grupo abre no lugar, um por vez. Celular: Alunos,
  Comercial, Financeiro (etapa 2), Dashboard e Mais (Acompanhamento, Registros, Configurações, Notificações); as telas do grupo são
  abas no topo (`AbasDoGrupo`). Substitui a organização do menu descrita em 27 e 28/12/2026.

- Etapa 2 feita (31/12/2026, migration `financeiro_despesas_recebimentos`): grupo Financeiro no menu,
  visível para toda a equipe por enquanto: `/financeiro` (entrou, saiu e sobrou no mês), `/recebimentos`, `/despesas` e `/ajustes`.
  Decisões do usuário: vendedor não tem comissão; repasse à instituição é por aluno (ver "Repasse às instituições",
  01/01/2027); despesa com polo opcional ("Geral"); só boleto espera baixa, as outras formas entram como recebidas.
  - `pagamentos` segue sendo o combinado; `parcelas` é o que entra de fato, criada só por gatilho em `pagamentos` (o app altera apenas
    `pago_em`, `conferir` e `taxa`). Editar pagamento altera a linha existente (`cruzarPagamentos` em `src/lib/financeiro.ts`), nunca
    apaga e recria: parcela recebida fica e o que falta é redividido. Boleto com parcela recebida não sai nem troca de forma.
  - Boleto que já estava vencido ao entrar no sistema fica "A conferir" (não conta como atrasado) até alguém dizer se foi pago; o
    usuário confere pelo Asaas à mão.
  - Cartão: o banco adianta o valor e fica com uma %. `taxas_cartao` (débito e crédito de 1 a 12x); a taxa do dia fica gravada na parcela.
  - Despesa que repete: `despesas_fixas` lança até 2 meses à frente (pg_cron `despesas-fixas`, dia 1º). Comprovante no bucket privado
    `comprovantes`. Categoria com `aquisicao` ("traz alunos") entra no CAC da etapa 6.
  - Sino: `conta_pagar`, de 3 dias antes até pagar; "Feito" marca a despesa como paga hoje.

- Etapa 3 publicada (31/12/2026, migration `asaas_boletos`; testada só na conta de testes; falta a chave da conta da escola na Vercel e o aviso): boletos pelo Asaas.
  Decisões do usuário: gerar por botão na ficha, depois de conferir; ligar os boletos que já existem no Asaas e dar baixa sozinho; sem
  multa nem juros enviados pelo sistema (valem os da conta do Asaas, ver 01/01/2027); a equipe avisa o aluno pelo WhatsApp (cliente novo é criado com os avisos do Asaas desligados); aluno
  cancelado: a ficha pergunta se quer cancelar os boletos abertos. Pix no boleto depende da conta do Asaas.
  - Uma cobrança por parcela (`externalReference` = id da parcela; `parcelas.asaas_id`, `asaas_link`, `tarifa`). Só o servidor fala com o
    Asaas (`src/lib/asaas.ts`); regras puras em `src/lib/asaas-regras.ts`. Vai para o Asaas só nome, CPF, valor e vencimento.
  - Aviso (webhook) em `/api/asaas`, protegido por `ASAAS_WEBHOOK_TOKEN`: só diz qual cobrança mudou; a situação é lida na API.
  - Parcela com boleto aberto no Asaas não é apagada nem muda de valor (gatilho `proteger_boleto_asaas`, erro `boleto_asaas_aberto`):
    cancela o boleto primeiro. O preço do curso, com boleto aberto, só muda se o total bater com o pagamento. Parcela ligada não recebe baixa à mão.
  - Financeiro > Ajustes, "Conferir com o Asaas": mostra o que vai mudar, liga os boletos às parcelas pelo CPF, valor e vencimento e dá baixa
    nos pagos. Recebida aqui e aberta lá só aparece na lista, não muda.
  - Conta da escola ligada em 31/12/2026 (244 boletos ligados, 142 recebidos); aviso (webhook) criado no painel, falta ver o primeiro pagamento real dar baixa. A configuração de avisos do Asaas
    não é alterada pelo sistema (decisão do usuário) e nada é enviado a aluno sem clique da equipe: a única exceção é "Gerar boletos", que desliga
    os avisos só daquele aluno antes de criar (o Asaas agenda os avisos ao criar o boleto); se não desligar, não gera. Cancelar boletos pede a senha de acesso e avisa que vale no Asaas.
  - Boleto pago com juros casa pelo `originalValue`; entre cobranças repetidas no mês vale a paga, mesmo que a aberta já estivesse ligada. O Asaas é a referência quando a ficha diverge (usuário, 31/12/2026).
  - Chaves: `node scripts/asaas-configurar.mjs` (a chave fica no .env.local sem o "$"; o tipo dela define testes ou produção).

- Ícones de editar e excluir (31/12/2026, pedido do usuário): em listas e cartões só aparecem ao passar o mouse (classe `acoes-hover` dentro de um
  elemento `group`, em `globals.css`) ou pelo teclado; em tela de toque ficam à vista. Configurações segue com `classeAcoes`.

- Etapa 4 publicada (31/12/2026, migration `leads_crm`; falta o teste do usuário): "Interessados" passou a se
  chamar **Leads** nas telas (`/leads`; `/interessados` redireciona). No banco a tabela segue `interessados` e o tipo de aviso, `interessado`.
  - Funil: Novo → Em conversa → Proposta enviada → Matriculou ou Desistiu (`src/lib/leads.ts`). Computador: quadro com
    arrastar (Matriculou abre o cadastro; Desistiu pede o motivo) ou lista; celular: lista com filtro.
  - 31/12/2026 (migration `leads_sem_vai_matricular`): saiu a etapa "Vai matricular"; Desistiu virou coluna do quadro. Cada coluna tem uma linha
    colorida (`linha` em `ETAPAS`); Matriculou e Desistiu mostram os 10 últimos, com "Ver todos". Sem números do mês na tela.
    Quem desistiu fica registrado e pode voltar para outra etapa, sem data nem aviso para chamar de novo (decisão do usuário). Ficha do lead só com o que se usa na conversa (mudança de etapa
    fica no histórico, fora da tela); demais campos recolhidos, também em "Novo lead".
  - Obrigatórios: nome, WhatsApp e como conheceu. WhatsApp repetido (lead ou aluno) avisa e oferece abrir, sem bloquear.
  - Responsável = vendedor do lead. `vendedores.usuario_id` liga o vendedor à conta (Configurações, "Avisos dos leads"): o aviso vai só para ela no
    sino e no resumo das 9h; sem responsável ou sem conta, vai para todos. Registros mostra todos.
  - Anotação, mensagem aberta, "Feito" e mudança de etapa contam como contato (`ultimo_contato_em`). Avisos: ver a etapa 5.
  - `lead_historico`: só inclusão; some com o lead. Mudança de etapa entra por gatilho.
  - Mensagens de WhatsApp (textos do usuário) em `mensagens_leads`, editáveis em Configurações. Quem envia é a pessoa. "Valores" passa para
    Proposta enviada. {atendente} = quem está usando; as linhas {documento_1..3} viram a lista inteira de exigências do curso, sem o contrato.
  - `motivos_desistencia`: lista editável; "Outro" é fixo e pede texto. Contagem no filtro "Desistiram".
  - Contatos antigos não são importados: entram quando voltarem a falar.
  - 31/12/2026: menu do computador mais espaçado (alturas e vãos crescem com a tela; em tela baixa ficam no mínimo, sem rolar). Barra do
    celular: fundo desfocado atrás do círculo da aba (fora de elementos com filter/mask, senão o desfoque não funciona).
  - "Acesso às plataformas" virou "Acessos da escola" e foi do grupo Alunos para o rodapé do menu (no celular, em "Mais").

- Etapa 5 publicada (31/12/2026, migrations `leads_ex_aluno` e `leads_ex_aluno_certificado`): cross-sell dentro de Leads. Decisões do usuário: só depois de retirar o certificado ("Concluído" na tela; quem retira não tem pendência); sem desconto; sem
  mensagem pronta (o WhatsApp do ex-aluno só abre a conversa).
  - Todos os leads: 3 dias sem contato (contados a partir de 04/01/2027, `INICIO_CONTAGEM`) sobem para o topo da coluna com uma bolinha no
    cartão, sem aviso no sino. No sino só a data marcada em "Falar de novo em".
  - Retirou o certificado → gatilho em `matriculas` cria o lead na coluna "Ex-aluno" (`criar_lead_ex_aluno`), com vendedor e polo da matrícula. Não cria
    com outro curso em andamento, lead aberto ou curso mais alto; desistiu depois da retirada, não volta. Retirada desfeita tira o cartão
    intocado; matrícula nova por fora passa para "Matriculou"; aluno excluído leva o lead.
  - Oferta (`oQueOferecer` em `src/lib/leads.ts`; níveis repetidos em `nivel_curso` no banco): Fundamental → Médio; Médio → Técnico, Técnico por
    Competência ou Graduação; Técnicos → Graduação; Graduação → Pós.
  - A tela Ex-alunos saiu (`/ex-alunos` leva para `/leads`; tabela `ex_alunos_contatos` sem uso).
  - Desistências fora do quadro e dos filtros: só no ícone com contagem ao lado de "Novo lead" (abre a lista; aceita o cartão arrastado). A ideia
    é não insistir com quem desistiu.

- **Aba Métricas removida em 31/12/2026, a pedido do usuário** (não faz sentido por enquanto; código no Git, commit `1ee6739`). No banco ficaram
  a função `metricas_financeiro`, sem uso, e a coluna `categorias_despesa.aquisicao` ("traz alunos", também tirada das telas). O texto abaixo é só o registro de como era.
- Etapa 6 publicada (31/12/2026, migration `metricas_financeiro`): aba Métricas no Financeiro (`/financeiro/metricas`), para toda a equipe, contando desde
  01/01/2027 (`INICIO_METRICAS` em `src/lib/metricas.ts`). O "i" de cada número abre um balão curto:
  uma frase e as três situações; passar o mouse (ou tocar) em cada uma mostra o que falta para chegar nela (`comoMudar`).
  - Aluno novo = primeira matrícula não cancelada no período. CAC = despesas "traz alunos" pagas ÷ alunos novos (só a categoria Placas, antiga
    Marketing, por decisão do usuário). LTV = o que esses alunos já pagaram, líquido de taxas ÷ alunos novos. Régua dos dois: LTV/CAC 3 e 1.
  - Leads matriculados: 20% e 10%; ex-aluno fora do total, aparece por origem. Sobra sobre o que entrou: 20% e 0%.
  - Menos de 5 alunos novos, menos de 10 leads ou sem despesa paga: "Cedo para avaliar".
  - O repasse à instituição (valor e momento) foi definido em 01/01/2027: ver "Repasse às instituições".

- Ajustes do financeiro, "Custos fixos" (31/12/2026, pedido do usuário; era "Categorias de despesa"): lista `despesas_fixas` ativas com polo (ou Geral),
  valor e total por mês. Só o que tem o mesmo valor todo mês; luz e água, que variam, vão em Despesas. Nome escrito, sem lista. Novo repete
  todo mês, a pagar, no dia do vencimento que a pessoa informa (nunca preencher vencimento sozinho nem mostrar na lista). Alterar ou excluir vale
  para as contas não pagas de hoje em diante (as de antes do próximo vencimento escolhido saem); pagas e vencidas ficam.
  Categorias não têm mais tela própria: em Despesas a categoria é escrita (com sugestões) e criada se não existir. O usuário apagou as iniciais.

- Financeiro em uma tela só no menu (31/12/2026, pedido do usuário): item "Financeiro" com o ícone $, sem submenu. No topo da tela, o filtro
  Mensal (a antiga Visão geral, abre primeiro), Recebimentos e Despesas, que leva o mês escolhido de uma para a outra, e a engrenagem dos
  Ajustes (`financeiro/layout.tsx` e `filtro.tsx`). Os endereços não mudaram.

- Etapa 7 em espera (31/12/2026): contratos pela Assine Mais, DESLIGADA até o usuário combinar com Frank e Glores. Não ligar sem ele mandar.
  Resumo, perguntas e plano em `docs/etapa-7-assine-mais.md`: ler antes de responder ou retomar.
  Quando o usuário disser "vamos fazer sobre o assine-mais" (ou parecido): ler esse arquivo, dar o resumo e pedir as respostas que faltam.
  - Pronto: `src/lib/assinemais.ts` (servidor) e `src/lib/assinemais-regras.ts`; nenhuma tela usa. Criar, enviar ou cancelar só com
    `ASSINEMAIS_LIGADO=sim`. Só a leitura foi testada (plano Básico: 10 contratos por mês); a escrita nunca foi testada na API.
  - A chave do `.env.local` é da conta REAL. O manual cita uma conta de testes, que não apareceu na tela da escola: não criar nada sem combinar.
  - Decidido: só o contrato; o sistema preenche o modelo com os dados da ficha; assinado vai para a pasta do aluno e marca o Contrato; assinado
    no papel é escaneado na ficha, sem passar pela plataforma; assinam Frank e o aluno; sem lembrete automático.
  - Falta: modelo em branco de cada instituição intermediadora (a princípio um contrato por instituição); como Frank assina (hoje quase todas têm uma pessoa só); menor de idade; se o link
    funciona sem o envio pela plataforma (`sendForSignature` manda e-mail ou WhatsApp ao aluno). Depois: telas, migration e aviso (webhook).

- Mapa das placas (31/12/2026, pedido do usuário; migration `placas_mapa`): `/placas`, no grupo Comercial, para toda a equipe. Tabela `placas` (nome,
  endereço, cidade, ponto, observação). Pinos num mapa de Porto Alegre, Cachoeirinha e região, contador no canto e total por cidade. Nova placa: buscar o
  endereço ou tocar no mapa, e arrastar o pino. Leaflet + OpenStreetMap, sem chave nem custo (`src/lib/placas.ts`): os créditos no canto do mapa são
  obrigatórios; a busca (Nominatim) aceita 1 consulta por segundo e só pelo botão, nunca a cada letra. Serviço gratuito, sem garantia: se sair do ar, trocar o fornecedor.
  Rendimento (pedido do usuário): `placas.origem_id` liga a placa à opção dela no tópico Placas de Como conheceu (uma opção, uma placa); o número do pino são os
  alunos dela (view `alunos_por_opcao`, mesma regra do Dashboard, todo o período). Opção sem lugar aparece em "Falta colocar no mapa"; placa nova pode criar a opção.

- Repasse às instituições (01/01/2027, pedido do usuário; migration `repasses`): valor fixo por matrícula, por instituição, curso e modalidade, pago na
  matrícula. Valores em Financeiro > Ajustes (`repasse_valores`); o de cada matrícula fica gravado em `repasses`, só por gatilho. Vale para todas as matrículas,
  inclusive as antigas. **Nunca na ficha impressa nem no ficha.pdf** (o aluno não pode ver): por isso fica fora de `matriculas`.
  - Aparece ao escolher a instituição (cadastro e edição), na ficha (aba Cursos), embaixo do Faturamento no Dashboard (-Y de repasse) e somado no "Saiu" do
    Financeiro, no mês do contrato. Não vira conta em Despesas.
  - Cancelou até o 7º dia depois da data do contrato (inclusive): volta (`devolvido`); depois se perde e continua contando (migration `repasse_setimo_dia`). `matriculas.cancelado_em` = dia do
    cancelamento, corrigível em "Atualizar situação". Quem para de pagar não devolve.
  - Fundamental e Médio separados no mesmo contrato (mesma instituição, modalidade e data) pagam o valor de "Médio e fundamental", metade em cada.
  - Curso sem valor na tabela: "Sem valor definido"; ao preencher, as matrículas antigas sem valor são completadas. Mudar um valor não mexe nas antigas.
  - Ftec e Unicorp não trabalham mais com a escola, mas continuam no cadastro (decisão do usuário).
- Multa e juros dos boletos (01/01/2027): 2% e 10% ao mês, configurados na conta do Asaas. O sistema não envia `fine` nem `interest`: pela documentação, assim vale
  a configuração da conta, e mandar vazio a apagaria. Sem desconto para quem paga antes; exceções caso a caso.

## Pendências para o usuário revisar (testar com alunos fictícios na Vercel e depois excluir)
- Fase 6: "Enviar teste" chegando no iPhone, no computador e no Android; o 1º resumo das 9h chega uma vez só
  (só sai quando houver avisos no sino).
- Fase 4 (sino e Registros): WhatsApp com mensagem pronta, "Feito" indo para Registros, aviso atrasado em vermelho e o
  balão voltando a cada dia de atraso; aniversário virando "Não feito" depois de 3 dias.
- Fase 5: números do Dashboard batendo com os alunos fictícios.
- Drive: envio de documentos e das fotos/certificado/termo da entrega do certificado.
- Exclusão: mensagem de item em uso em Configurações; excluir os alunos fictícios pela ficha (senha de exclusão).
- Fase 7: cadastrar um aluno fictício, depois cadastrar de novo com o mesmo CPF e mesclar com outro curso.
- Aniversário: botão de WhatsApp no sino; no computador copia a imagem e abre a conversa (colar e enviar, WhatsApp
  Web do 99011-1111); no celular abre o Compartilhar com a imagem e o texto (conferir emojis 🥳 💙).
- Fase 8: entrar com a conta de Frank ou Glores (ou uma conta nova) e ver o tour abrir sozinho; testar o "?" em cada
  tela e o "Ver o tour de novo" no perfil, no computador e no celular.
- Aniversário no computador: botão verde → Compartilhar do Windows → WhatsApp → aluno; conferir imagem e texto.
- Novo aluno: ligar o aviso em Notificações numa conta, cadastrar aluno fictício pela outra e ver o sino e o push.
- Lixeira de arquivo na ficha; exportar para Excel em Alunos e Acompanhamento; cartões da lista no celular.
- Etapa D: no dia 1º conferir o push e o PDF na pasta RELATÓRIOS; ícone novo do app (remover e adicionar de novo à Tela de Início).
- Acessos: sair e entrar de novo; conferir o push "Novo acesso" e a lista em Perfil.
- Fase 7: "Fazer backup agora" em Configurações → conferir a planilha na pasta BACKUP do Drive (abrir no Excel ou
  Planilhas Google); no domingo, conferir a cópia automática.

## Fase 8: tour guiado (concluída em 26/12/2026; falta o teste do usuário)

### Decisões (26/12/2026)
- Passo a passo dentro do sistema para Frank e Glores, que são mais velhos: linguagem simples, letra grande, um passo
  por vez, o que está sendo explicado fica em destaque (fundo escurecido, borda amarela), sempre com Voltar, Próximo e
  "Sair do tour"; teclas Esc e setas também funcionam. Sem biblioteca: `src/components/tour/tour.tsx` (motor) e
  `src/components/tour/passos.ts` (textos; o destaque é achado por seletor CSS ou `data-tour` nas telas).
- Abre sozinho no 1º acesso de cada conta (tour completo, passando por Alunos, Acompanhamento, sino, Dashboard,
  Registros, Configurações e Perfil). Ao terminar ou sair, grava `perfis.tour_visto_em` (vale em qualquer aparelho;
  cada um altera só a própria linha, grant por coluna; migration `fase8_tour`).
- Rever: botão "?" no topo de toda tela (tour daquela tela) e "Ver o tour de novo" em /perfil (tour completo).
- No celular, textos próprios quando o menu ou o botão muda de lugar.

### Pronto quando
- Conta nova vê o tour sozinha uma vez; depois só pelo "?" ou pelo perfil.
- Cada passo destaca o lugar certo no computador e no celular; sem o elemento, o texto aparece no meio.
- `lint`, checagem de tipos e build passam.

## SQL da migration inicial
```sql
create type matricula_status as enum ('matriculado','em_curso','concluido','certificado_retirado','trancado','cancelado');
create type documento_status as enum ('pendente','enviado','conferido');
create type pasta_status as enum ('pendente','criada','erro');

create table perfis (
  id uuid primary key references auth.users(id) on delete cascade,
  nome text not null,
  ativo boolean not null default false,
  criado_em timestamptz not null default now()
);

create table cursos (
  id uuid primary key default gen_random_uuid(),
  nome text not null unique,
  modalidade text not null,
  duracao_meses int check (duracao_meses > 0),
  ativo boolean not null default true
);

create table alunos (
  id uuid primary key default gen_random_uuid(),
  matricula_numero bigint generated always as identity unique,
  nome text not null,
  cpf text not null unique check (cpf ~ '^[0-9]{11}$'),
  nascimento date not null,
  genero text,
  telefone text,
  email text,
  cidade text,
  bairro text,
  escolaridade text,
  como_conheceu text,
  consentimento_marketing_em timestamptz,
  foto_drive_id text,
  drive_folder_id text unique,
  pasta_status pasta_status not null default 'pendente',
  extras jsonb not null default '{}',
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create table matriculas (
  id uuid primary key default gen_random_uuid(),
  aluno_id uuid not null references alunos(id),
  curso_id uuid not null references cursos(id),
  status matricula_status not null default 'matriculado',
  data_inicio date not null default current_date,
  data_conclusao date,
  data_retirada_certificado date,
  unique (id, aluno_id),
  check (data_conclusao is null or data_conclusao >= data_inicio),
  check (data_retirada_certificado is null or
         (data_conclusao is not null and data_retirada_certificado >= data_conclusao)),
  check (status not in ('concluido','certificado_retirado') or data_conclusao is not null),
  check ((status = 'certificado_retirado') = (data_retirada_certificado is not null))
);

-- curso_id nulo = documento exigido em todos os cursos
create table tipos_documento (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  curso_id uuid references cursos(id),
  obrigatorio boolean not null default true,
  unique nulls not distinct (nome, curso_id)
);

create table documentos (
  id uuid primary key default gen_random_uuid(),
  aluno_id uuid not null references alunos(id),
  matricula_id uuid,
  tipo_id uuid not null references tipos_documento(id),
  status documento_status not null default 'pendente',
  drive_file_id text,
  enviado_em timestamptz,
  foreign key (matricula_id, aluno_id) references matriculas(id, aluno_id),
  check (status = 'pendente' or drive_file_id is not null)
);

create table historico (
  id bigint generated always as identity primary key,
  aluno_id uuid not null references alunos(id),
  usuario_id uuid,
  tabela text not null,
  acao text not null,
  antes jsonb,
  depois jsonb,
  criado_em timestamptz not null default now()
);

create index on matriculas (aluno_id);
create index on documentos (aluno_id);
create index on historico (aluno_id, criado_em desc);

create function usuario_ativo() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.perfis where id = auth.uid() and ativo);
$$;

create function criar_perfil() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.perfis (id, nome) values (new.id, coalesce(new.email, 'sem nome'));
  return new;
end $$;
create trigger ao_criar_usuario after insert on auth.users
  for each row execute function criar_perfil();

create function tocar_atualizado_em() returns trigger
language plpgsql set search_path = '' as $$
begin new.atualizado_em = now(); return new; end $$;
create trigger alunos_atualizado before update on alunos
  for each row execute function tocar_atualizado_em();

create function registrar_historico() returns trigger
language plpgsql security definer set search_path = '' as $$
declare linha jsonb := to_jsonb(new);
begin
  insert into public.historico (aluno_id, usuario_id, tabela, acao, antes, depois)
  values (
    coalesce(linha->>'aluno_id', linha->>'id')::uuid,
    auth.uid(), tg_table_name, tg_op,
    case when tg_op = 'UPDATE' then to_jsonb(old) end, linha
  );
  return new;
end $$;
create trigger hist_alunos after insert or update on alunos
  for each row execute function registrar_historico();
create trigger hist_matriculas after insert or update on matriculas
  for each row execute function registrar_historico();
create trigger hist_documentos after insert or update on documentos
  for each row execute function registrar_historico();

create view pendencias with (security_invoker = true) as
select m.aluno_id, m.id as matricula_id, t.id as tipo_id, t.nome as documento
from matriculas m
join tipos_documento t on t.obrigatorio and (t.curso_id is null or t.curso_id = m.curso_id)
where m.status not in ('cancelado','trancado')
  and not exists (
    select 1 from documentos d
    where d.aluno_id = m.aluno_id and d.tipo_id = t.id
      and (d.matricula_id is null or d.matricula_id = m.id)
      and d.status <> 'pendente'
  );

alter table perfis enable row level security;
alter table cursos enable row level security;
alter table alunos enable row level security;
alter table matriculas enable row level security;
alter table tipos_documento enable row level security;
alter table documentos enable row level security;
alter table historico enable row level security;

revoke all on perfis, cursos, alunos, matriculas, tipos_documento, documentos, historico, pendencias from anon, authenticated;
grant select on perfis, historico, pendencias to authenticated;
grant select, insert, update on cursos, alunos, matriculas, tipos_documento, documentos to authenticated;

create policy ler on perfis for select to authenticated using (id = auth.uid() or usuario_ativo());
create policy ler on historico for select to authenticated using (usuario_ativo());
create policy equipe on cursos for all to authenticated using (usuario_ativo()) with check (usuario_ativo());
create policy equipe on alunos for all to authenticated using (usuario_ativo()) with check (usuario_ativo());
create policy equipe on matriculas for all to authenticated using (usuario_ativo()) with check (usuario_ativo());
create policy equipe on tipos_documento for all to authenticated using (usuario_ativo()) with check (usuario_ativo());
create policy equipe on documentos for all to authenticated using (usuario_ativo()) with check (usuario_ativo());
```