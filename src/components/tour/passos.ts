// Textos do tour guiado (Fase 8). Escritos para Frank e Glores: frases curtas, sem termos técnicos.
// alvo: seletor CSS do que fica em destaque (o primeiro visível na tela); sem alvo, a janela fica no meio.
// celular: texto no lugar do normal quando a tela é de celular (o menu e alguns botões mudam de lugar).

export type Passo = {
  titulo: string;
  texto: string;
  celular?: string;
  alvo?: string;
  /** Só no tour completo: página onde o passo acontece. */
  pagina?: string;
};

const MENU = 'nav[aria-label="Seções"]';

export function tourCompleto(nome: string): Passo[] {
  const primeiro = nome.trim().split(/\s+/)[0] || "";
  return [
    {
      pagina: "/alunos",
      titulo: primeiro ? `Olá, ${primeiro}!` : "Olá!",
      texto:
        "Vou mostrar, com calma, onde fica cada coisa no sistema. Leva uns 3 minutos.\n\nToque em Próximo para seguir, em Voltar para ver de novo e em Sair para fechar quando quiser.",
    },
    {
      pagina: "/alunos",
      alvo: MENU,
      titulo: "Este é o menu",
      texto: "Cada desenho é uma parte do sistema. Pare o mouse em cima de um desenho para ver as telas que ficam dentro dele e clique na que você quer.",
      celular: "Ele fica aqui embaixo. Toque num desenho para mudar de tela. Quando a parte tem mais de uma tela, os nomes aparecem no alto da página.\n\nO último, Mais, abre o acompanhamento, os registros, as notificações e as configurações.",
    },
    {
      pagina: "/alunos",
      alvo: 'a[href="/alunos/novo"]',
      titulo: "Cadastrar um aluno",
      texto:
        "Toque em Novo aluno. O cadastro tem 5 partes e o sistema avisa se faltar alguma informação.\n\nSe o aluno já estudou aqui, digite o CPF dele: o sistema avisa e já puxa os dados.",
    },
    {
      pagina: "/alunos",
      alvo: 'input[name="q"]',
      titulo: "Achar um aluno",
      texto: "Digite aqui o nome, o CPF ou o número da matrícula. Depois toque no aluno para abrir a ficha dele.",
    },
    {
      pagina: "/acompanhamento",
      alvo: '[data-tour="lista-acompanhamento"]',
      titulo: "Acompanhamento",
      texto:
        "Aqui aparece tudo o que precisa de atenção: documento faltando, prazo chegando, certificado para entregar. O mais urgente fica em cima.",
      celular:
        "Aqui aparece tudo o que precisa de atenção: documento faltando, prazo chegando, certificado para entregar. O mais urgente fica em cima.\n\nNo celular, chegue aqui pelo botão Mais.",
    },
    {
      pagina: "/acompanhamento",
      alvo: 'nav[aria-label="Tipos de pendência"], [data-tour="filtros-celular"]',
      titulo: "Ver só um tipo",
      texto: "Escolha um tipo para ver só ele. Por exemplo: só os documentos que faltam.",
    },
    {
      alvo: '[data-tour="sino"]',
      titulo: "O sino de avisos",
      texto:
        "O número vermelho mostra quantos avisos há para ver, como o aniversário de um aluno.\n\nToque no aviso para mandar mensagem pelo WhatsApp. Depois de mandar, toque em Feito.",
    },
    {
      pagina: "/dashboard",
      alvo: 'nav[aria-label="Período"]',
      titulo: "Números da escola",
      texto: "Aqui estão os totais: matrículas, cursos e vendas. Escolha o período nestes botões.",
    },
    {
      pagina: "/registros",
      alvo: '[data-tour="tabela-registros"]',
      titulo: "Registros",
      texto: "Tudo o que apareceu no sino fica guardado aqui: o que foi feito, quando e por quem. Também mostra o que está atrasado.",
      celular:
        "Tudo o que apareceu no sino fica guardado aqui: o que foi feito, quando e por quem. No celular, chegue aqui pelo botão Mais ou pelo sino.",
    },
    {
      pagina: "/configuracoes",
      alvo: '[data-tour="listas"]',
      titulo: "Configurações",
      texto: "Aqui ficam as opções que aparecem no cadastro: polos, vendedores, cursos. Só mexa quando precisar mudar uma opção.",
      celular: "Aqui ficam as opções que aparecem no cadastro: polos, vendedores, cursos. Só mexa quando precisar mudar uma opção. No celular, chegue aqui pelo botão Mais.",
    },
    {
      alvo: '[data-tour="ajuda"]',
      titulo: "Botão de ajuda",
      texto: "Ficou com dúvida em alguma tela? Toque neste ponto de interrogação e eu explico aquela tela.",
    },
    {
      pagina: "/perfil",
      alvo: '[data-tour="rever-tour"]',
      titulo: "Pronto!",
      texto: "Para ver este tour inteiro de novo, venha em Meu perfil e toque neste botão.\n\nBom trabalho!",
    },
  ];
}

// Tour de cada tela (botão "?").
const TELAS: Record<string, Passo[]> = {
  "/alunos": [
    {
      alvo: 'a[href="/alunos/novo"]',
      titulo: "Cadastrar um aluno",
      texto: "Toque em Novo aluno para cadastrar. Se o aluno já estudou aqui, digite o CPF dele e o sistema puxa os dados.",
    },
    {
      alvo: '[aria-label="Resumo"]',
      titulo: "Resumo",
      texto: "Estes números mostram quantos alunos estão em curso, com documento faltando e com certificado para retirar. Toque num número para ver esses alunos.",
    },
    {
      alvo: 'input[name="q"]',
      titulo: "Achar um aluno",
      texto: "Digite o nome, o CPF ou o número da matrícula. Depois toque no aluno para abrir a ficha.",
    },
    {
      alvo: 'nav[aria-label="Filtros de alunos"], [data-tour="filtros-celular"]',
      titulo: "Filtros",
      texto: "Escolha uma situação ou um polo para ver só esses alunos.",
    },
  ],
  "/alunos/novo": [
    {
      alvo: 'nav[aria-label="Etapas do cadastro"]',
      titulo: "As 5 partes do cadastro",
      texto: "Preencha uma parte de cada vez e toque em Próximo, lá embaixo. A parte em que você está fica em azul escuro.",
    },
    {
      alvo: 'input[name="cpf"]',
      titulo: "CPF",
      texto: "Digite só os números. Se o aluno já estiver cadastrado, o sistema pergunta se você quer juntar com o cadastro dele: os cursos antigos continuam salvos e entra só o curso novo.",
    },
    {
      titulo: "Campos com *",
      texto: "Os campos com asterisco (*) são obrigatórios. Se faltar algum, o sistema mostra qual é.\n\nDocumentos que você não tiver agora ficam pendentes e podem ser anexados depois, na ficha.",
    },
  ],
  "/alunos/[id]": [
    {
      alvo: 'nav[aria-label="Seções da ficha"]',
      titulo: "A ficha do aluno",
      texto: "A ficha é dividida em partes: Resumo, Cursos e financeiro, Documentos e Histórico. Toque numa delas para ver só aquela parte.",
      celular: "A ficha é dividida em partes: Resumo, Cursos (com o financeiro), Docs (documentos) e Histórico. Toque numa delas para ver só aquela parte.",
    },
    {
      alvo: '[aria-label="Ações"]',
      titulo: "O que dá para fazer",
      texto: "Daqui você edita os dados, muda a situação do curso, chama o aluno no WhatsApp e imprime a ficha.",
    },
    {
      alvo: "[data-tour=\"aba-documentos\"]",
      titulo: "Documentos",
      texto: "Aqui ficam os documentos do aluno. Toque na seta para enviar o arquivo que o aluno mandou: ele vai para a pasta do aluno no Google Drive. O número em amarelo mostra quantos faltam.",
    },
    {
      alvo: "#andamento",
      titulo: "Andamento do curso",
      texto: "Cada bolinha é uma etapa. Verde já foi feita, azul é onde o aluno está agora. O botão embaixo da etapa azul resolve com a data de hoje.",
    },
    {
      alvo: "#observacoes",
      titulo: "Observações",
      texto: "Escreva aqui combinados e lembretes sobre o aluno.",
    },
  ],
  "/alunos/[id]/editar": [
    {
      titulo: "Editar o aluno",
      texto: "Em \"Editar informações\" você corrige os dados, o curso e o pagamento. Em \"Atualizar situação\" você marca as datas de cada etapa do curso. Cada quadro tem o seu botão Salvar.",
    },
  ],
  "/acompanhamento": [
    {
      alvo: '[data-tour="lista-acompanhamento"]',
      titulo: "O que precisa de atenção",
      texto: "Cada linha é algo a fazer. O mais urgente fica em cima. Os botões da linha resolvem com a data de hoje; toque no nome para abrir a ficha.",
    },
    {
      alvo: 'nav[aria-label="Tipos de pendência"], [data-tour="filtros-celular"]',
      titulo: "Ver só um tipo",
      texto: "Escolha um tipo para ver só ele. Por exemplo: só os documentos que faltam.",
    },
  ],
  "/dashboard": [
    {
      alvo: 'nav[aria-label="Período"]',
      titulo: "Período",
      texto: "Escolha de quando são os números: últimos 12 meses, este ano, ano passado ou tudo.",
    },
    {
      alvo: 'nav[aria-label="Polo"]',
      titulo: "Polo",
      texto: "Escolha um polo para ver só os números dele.",
    },
    {
      alvo: '[aria-label="Totais"]',
      titulo: "Totais",
      texto: "Os números principais. Mais abaixo vêm os gráficos por curso, vendedor, cidade e idade.",
    },
  ],
  "/financeiro": [
    {
      alvo: '[data-tour="resumo-financeiro"]',
      titulo: "O dinheiro do mês",
      texto: "Aqui está quanto entrou, quanto saiu e quanto sobrou no mês. Use as setas para ver outro mês.",
    },
    {
      alvo: 'nav[aria-label="Telas do financeiro"]',
      titulo: "Recebimentos e despesas",
      texto: "Toque em Recebimentos para ver os boletos dos alunos e em Despesas para ver as contas da escola. A engrenagem ao lado abre os ajustes.",
    },
  ],
  "/financeiro/recebimentos": [
    {
      titulo: "Recebimentos",
      texto: "Aqui ficam os boletos dos alunos. Em Mostrar, escolha se quer ver os que faltam receber, os atrasados ou os já recebidos.",
    },
    {
      alvo: '[data-tour="lista-recebimentos"]',
      titulo: "Marcar como recebido",
      texto: "Marque o quadradinho dos boletos que foram pagos. Embaixo aparece o botão para dizer em que dia o dinheiro entrou.",
    },
  ],
  "/financeiro/despesas": [
    {
      alvo: '[data-tour="nova-despesa"]',
      titulo: "Lançar uma despesa",
      texto: "Toque aqui para anotar uma conta da escola. Se ela vem todo mês, como o aluguel, marque Repetir todo mês.\n\nO sino avisa 3 dias antes de vencer e no dia.",
    },
  ],
  "/financeiro/ajustes": [
    {
      alvo: '[data-tour="taxas-cartao"]',
      titulo: "Porcentagem do cartão",
      texto: "Escreva aqui quanto o banco desconta em cada venda no cartão. O sistema calcula sozinho quanto sobra.",
    },
  ],
  "/placas": [
    {
      alvo: '[data-tour="mapa-placas"]',
      titulo: "Mapa das placas",
      texto: "Cada pino azul é uma placa da escola. O número dentro do pino é quantos alunos vieram por ela, pelo que foi marcado em Como conheceu no cadastro.",
    },
    {
      alvo: '[data-tour="nova-placa"]',
      titulo: "Colocar uma placa",
      texto: "Toque aqui, escreva a rua e a cidade e toque em Buscar. Se preferir, toque direto no mapa.\n\nDepois, arraste o pino vermelho para o lugar exato e salve.",
    },
  ],
  "/registros": [
    {
      alvo: '[data-tour="tabela-registros"]',
      titulo: "Registros",
      texto: "Cada linha é um aviso do sino: quando começou, se está atrasado ou quem fez e quando. O mais novo fica em cima.",
    },
    {
      alvo: 'main input[type="search"]',
      titulo: "Buscar",
      texto: "Digite o nome do aluno para achar os avisos dele.",
    },
  ],
  "/notificacoes": [
    {
      alvo: '[data-tour="preferencias"]',
      titulo: "O que aparece no sino",
      texto: "Marque os avisos que você quer ver no seu sino. Vale só para a sua conta.",
    },
    {
      alvo: '[data-tour="push"]',
      titulo: "Aviso no celular",
      texto: "Para receber um resumo no celular todo dia às 9h, toque em Ativar neste aparelho. No iPhone, antes, coloque o sistema na Tela de Início.",
    },
  ],
  "/configuracoes": [
    {
      alvo: '[data-tour="listas"]',
      titulo: "Listas do cadastro",
      texto: "Estas são as opções que aparecem no cadastro. Toque em + para incluir uma nova.",
      celular: "Estas são as opções que aparecem no cadastro. Para mudar ou excluir, segure o dedo na linha ou toque no lápis ao lado do +.",
    },
    {
      alvo: '[data-tour="atalhos"]',
      titulo: "Outras ferramentas",
      texto: "Aqui ficam o registro de tudo o que foi alterado no sistema e o backup (cópia de segurança) dos dados.",
    },
  ],
  "/perfil": [
    {
      titulo: "Meu perfil",
      texto: "Aqui você troca sua foto, seu nome, seu e-mail e sua senha.",
    },
    {
      alvo: '[data-tour="rever-tour"]',
      titulo: "Ver o tour de novo",
      texto: "Toque aqui quando quiser ver de novo o passo a passo do sistema inteiro.",
    },
  ],
};

export function chaveDaTela(pathname: string): string {
  if (TELAS[pathname]) return pathname;
  if (/^\/alunos\/[^/]+\/editar$/.test(pathname)) return "/alunos/[id]/editar";
  if (/^\/alunos\/[^/]+$/.test(pathname)) return "/alunos/[id]";
  return pathname;
}

export function tourDaTela(pathname: string): Passo[] {
  return (
    TELAS[chaveDaTela(pathname)] ?? [
      {
        titulo: "Ajuda",
        texto: "Esta tela ainda não tem explicação. Para ver o passo a passo do sistema inteiro, vá em Meu perfil e toque em Ver o tour de novo.",
      },
    ]
  );
}
