import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Política de Privacidade" };

const ATUALIZADA_EM = "24/12/2026";

export default function Privacidade() {
  return (
    <main className="bg-slate-100">
      <article className="mx-auto max-w-2xl px-6 py-12 text-slate-700 [&_h2]:mt-8 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-slate-900 [&_li]:mt-1 [&_p]:mt-3 [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:pl-6">
        <Link href="/" className="text-sm text-slate-500 underline underline-offset-4">
          ← UniDiFranco
        </Link>
        <h1 className="mt-4 text-3xl font-semibold text-slate-900">
          Política de Privacidade
        </h1>
        <p className="text-sm text-slate-500">Atualizada em {ATUALIZADA_EM}</p>

        <p>
          Esta política explica como o sistema de gestão de alunos da{" "}
          <strong>UniDiFranco</strong> trata dados pessoais. O sistema é de uso
          interno da escola e não tem cadastro público.
        </p>

        <h2>Quem é o responsável</h2>
        <p>
          A UniDiFranco é a controladora dos dados, nos termos da Lei Geral de
          Proteção de Dados (Lei nº 13.709/2018). Contato:{" "}
          <a href="mailto:unidifranco@gmail.com" className="underline">
            unidifranco@gmail.com
          </a>
          .
        </p>

        <h2>Quais dados tratamos</h2>
        <ul>
          <li>
            <strong>Equipe da escola:</strong> nome, e-mail e, quando usado o
            login com Google, o identificador e o e-mail da conta Google.
          </li>
          <li>
            <strong>Alunos:</strong> dados de matrícula (como nome, CPF, data de
            nascimento, contato, endereço, escolaridade e curso), andamento,
            conclusão e documentos entregues à escola.
          </li>
        </ul>

        <h2>Para que usamos</h2>
        <ul>
          <li>Permitir o acesso da equipe autorizada ao sistema.</li>
          <li>
            Gerir matrícula, acompanhamento, conclusão e emissão de certificados
            dos alunos.
          </li>
          <li>Cumprir obrigações legais e regulatórias da escola.</li>
          <li>
            Enviar comunicações de marketing apenas a alunos que derem
            consentimento, que pode ser retirado a qualquer momento.
          </li>
        </ul>

        <h2>Uso dos dados do Google</h2>
        <p>
          O sistema usa o Google de duas formas:
        </p>
        <ul>
          <li>
            <strong>Login com Google:</strong> recebe apenas nome, e-mail e
            identificador da conta, usados somente para identificar quem entra.
          </li>
          <li>
            <strong>Google Drive da escola:</strong> com a permissão{" "}
            <code>drive.file</code>, o sistema só acessa as pastas e os arquivos
            que ele mesmo criou (a pasta de alunos e os documentos enviados por
            ele). Não lê nenhum outro arquivo do Drive.
          </li>
        </ul>
        <p>
          O uso e a transferência de informações recebidas das APIs do Google
          seguem a{" "}
          <a
            href="https://developers.google.com/terms/api-services-user-data-policy"
            className="underline"
          >
            Política de Dados do Usuário dos Serviços de API do Google
          </a>
          , incluindo os requisitos de uso limitado. Esses dados não são
          vendidos, não são usados para publicidade e não são compartilhados com
          terceiros, exceto quando exigido por lei.
        </p>

        <h2>Onde os dados ficam</h2>
        <p>
          Os registros ficam em um banco de dados hospedado no Supabase, com
          acesso restrito à equipe liberada. Os documentos ficam no Google Drive
          da própria escola. As conexões são criptografadas.
        </p>

        <h2>Por quanto tempo</h2>
        <p>
          Pelo tempo necessário para as finalidades acima e para cumprir
          obrigações legais da escola, inclusive a guarda de registros
          escolares.
        </p>

        <h2>Seus direitos</h2>
        <p>
          Você pode pedir confirmação, acesso, correção, anonimização,
          portabilidade ou informações sobre o uso dos seus dados, e revogar
          consentimentos, pelo e-mail{" "}
          <a href="mailto:unidifranco@gmail.com" className="underline">
            unidifranco@gmail.com
          </a>
          . Quem entrou com o Google também pode remover o acesso do sistema em{" "}
          <a href="https://myaccount.google.com/permissions" className="underline">
            myaccount.google.com/permissions
          </a>
          .
        </p>

        <h2>Alterações</h2>
        <p>
          Esta política pode ser atualizada. A data no topo indica a versão
          vigente.
        </p>
      </article>
    </main>
  );
}
