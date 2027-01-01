# Etapa 7: contratos pela Assine Mais (em espera)

Situação em 31/12/2026: base pronta e **desligada**. Só continuar quando Eduardo pedir, depois de combinar com Frank e Glores.

## Resumo (o que responder quando Eduardo perguntar)

A ideia: na ficha, a equipe clica em "Gerar contrato"; o sistema escolhe o modelo da instituição intermediadora, preenche com
os dados do aluno e gera o PDF. A equipe confere e escolhe: mandar o link para assinar, o aluno assinar na hora na escola, ou
imprimir. Assinado pelo link, vai sozinho para a pasta do aluno no Drive e o Contrato fica como entregue.

- Funciona hoje: ler o saldo e a lista de contratos da conta da escola. O plano de R$ 32 aceitou a leitura.
- Nunca testado: criar um contrato pela integração.
- Não existe ainda: telas, preenchimento do modelo, banco e envio do assinado para o Drive.
- Falta para continuar: os modelos em branco e as respostas da lista abaixo.

## Já decidido

1. Só o contrato vai para assinatura.
2. Cada instituição intermediadora tem o seu modelo (a princípio; dito em 31/12/2026).
3. O sistema preenche o modelo com os dados da ficha.
4. Assinam a escola (Frank) e o aluno contratante. Aluno menor de idade: o responsável legal entra como segunda assinatura (Frank e Glores, 01/01/2027).
5. Assinado no papel: escanear na ficha (cartão Contrato), sem passar pela Assine Mais.
6. Assinado pelo link: vai sozinho para a pasta do aluno e marca o Contrato como entregue.
7. Nada sai para aluno sem clique da equipe. Lembrete automático sempre desligado.

## Perguntas para Frank e Glores

1. Os modelos em branco, em Word e sem dados de aluno, um por instituição:

   | Instituição (Configurações) | Modalidade | Modelo recebido |
   |---|---|---|
   | LA Educação | plataforma | não |
   | Ftec | plataforma e prova única | não |
   | CETU - Ronilson | prova única | não |
   | Uniapar Educação | plataforma | não |
   | Multipla | plataforma | não |
   | Unicorp | plataforma | não |

2. Na mesma instituição, o contrato muda por curso ou por prova única (caso da Ftec)?
3. Aluno com cursos em instituições diferentes: um contrato para cada uma?
4. Como Frank assina: a assinatura já vem no modelo ou ele assina cada contrato? (Em 95 das 100 solicitações consultadas só
   uma pessoa assinou.)
5. Aluno menor de idade: respondido em 01/01/2027, o responsável legal assina junto com o aluno. A confirmar com o advogado da escola:
   menos de 16 anos, só o responsável? Exige guardar nome, CPF e contato do responsável, que a ficha não tem.
6. A Assine Mais pode mandar a mensagem ao aluno quando a equipe clicar, ou só o WhatsApp da escola?
7. Bastam 10 contratos por mês? Já houve meses com 11, 13 e 14. Pelo site deles: Super, R$ 54, 20 por mês; Mega, R$ 110, 50.
8. Dados que o contrato conhecido pede e a ficha não guarda (RG com emissão e órgão, estado civil, nome da mãe, rua e
   número): entram no cadastro ou são digitados só ao gerar o contrato?

## O que já existe no código

- `src/lib/assinemais.ts` (só servidor): saldo, consultar, preparar (cria, põe quem assina e o PDF, sem enviar) e cancelar.
  Nenhuma tela usa. Criar e cancelar exigem `ASSINEMAIS_LIGADO=sim`.
- `src/lib/assinemais-regras.ts` e `testes/assinemais.test.mjs`: situação, saldo e dados de quem assina.
- `ASSINEMAIS_API_KEY` só no `.env.local`: é da conta **real** e vale até 30/12/2027. Não está na Vercel. Nunca colar no chat.
- `src/lib/contrato-ler.ts` lê os dois modelos conhecidos e serve de lista dos campos do contrato.

## O que o manual diz

Manual: https://app.assinemais.com/electronicsignature/api-docs (abre com a conta logada).
Base: `https://app.assinemais.com/api/rest/electronicSignature`, cabeçalho `api-key`.

| Ação | Chamada |
|---|---|
| Criar | `POST /signature-requests` (`description`, `sendReminder`, `contactChannel`) |
| Quem assina | `POST /signature-requests/{id}/signatory` |
| Arquivo (PDF ou .docx) | `POST /signature-requests/{id}/documents` (`fileName`, `fileContentBase64`) |
| Enviar | `POST /signature-requests/{id}/sendForSignature` (`channel`: `EMAIL` ou `WHATSAPP`, obrigatório: **manda mensagem**) |
| Assinar na hora | `POST /signature-requests/{id}/signatories/{sid}/embedded-session` (link de uso único, 15 minutos, sem código) |
| Consultar | `GET /signature-requests/{id}` (traz `signatoryLink` de cada pessoa) |
| Arquivos | `GET /signature-requests/{id}/documents` |
| Cancelar | `DELETE /signature-requests/{id}` (devolve o saldo) |
| Saldo | `GET /balance/active-balance-instances` |

- Aviso (webhook): cadastrado em Configurações > Seus dados; `POST` sem assinatura documentada, com o primeiro de corpo vazio, e
  precisa responder sempre 200. Usar só como sinal e ler a situação na API antes de dar o contrato como assinado.
- Conta de testes: citada no manual (Configurações > Chaves de integração), mas não apareceu na tela da escola. Não envia nada
  e não gasta saldo. Perguntar ao suporte (suporte@assinemais.com). Não trocar para a "nova versão" só por isso.

## Ordem ao retomar

1. Receber as respostas e os modelos. Conferir o manual de novo.
2. Conseguir a conta de testes. Sem ela, combinar com Eduardo um único teste na conta real, com dados fictícios, e cancelar.
3. Testar o que ainda é dúvida: criar pelo plano atual; se o link abre sem `sendForSignature`; se assinar na hora funciona sem
   envio; se `signatureProtocolFileContentBase64` é mesmo o contrato assinado; se o e-mail ou WhatsApp é exigido de quem assina.
4. Modelos por instituição em Configurações e preenchimento em PDF, com conferência na ficha antes de sair.
5. Migration (solicitação ligada ao aluno e às matrículas, RLS, grants do `service_role`) e telas na ficha.
6. Aviso `/api/assinemais`, PDF assinado no Drive e Contrato entregue.
7. Só então a chave na Vercel e `ASSINEMAIS_LIGADO=sim`, com autorização de Eduardo.
