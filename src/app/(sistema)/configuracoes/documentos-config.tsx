"use client";

import { useActionState, useOptimistic, startTransition } from "react";
import { adicionarTipoDocumento, alternarObrigatorio, type Resultado } from "./listas-actions";
import { campo, botaoPrimario, painel, tituloPainel } from "@/components/estilos";

type Tipo = { id: string; nome: string; obrigatorio: boolean };

export function DocumentosConfig({ tipos }: { tipos: Tipo[] }) {
  const [estado, acao, salvando] = useActionState(adicionarTipoDocumento, { erro: null } as Resultado);
  const obrigatorios = tipos.filter((t) => t.obrigatorio);
  const opcionais = tipos.filter((t) => !t.obrigatorio);

  return (
    <section className={`${painel} flex flex-col gap-5`}>
      <div>
        <h2 className={tituloPainel}>Documentos do aluno</h2>
        <p className="text-suave">
          Escolha, para cada documento, se ele é <b className="text-alerta">obrigatório</b> ou{" "}
          <b>opcional</b>. Os obrigatórios aparecem como <b>pendência</b> na ficha de todo aluno até
          serem anexados.
        </p>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <Grupo
          titulo={`Obrigatórios (${obrigatorios.length})`}
          vazio="Nenhum ainda. Marque abaixo os que todo aluno precisa entregar."
          tipos={obrigatorios}
          destaque
        />
        <Grupo titulo={`Opcionais (${opcionais.length})`} vazio="Todos são obrigatórios." tipos={opcionais} />
      </div>

      <form action={acao} className="flex flex-wrap items-center gap-3 border-t border-[#eef1f6] pt-4">
        <label className="min-w-56 flex-1">
          <span className="sr-only">Nome do novo tipo de documento</span>
          <input name="nome" required maxLength={120} placeholder="Novo tipo de documento" className={campo} />
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" name="obrigatorio" className="h-4 w-4 accent-azul" />
          Já entra como obrigatório
        </label>
        <button type="submit" disabled={salvando} className={botaoPrimario}>
          Adicionar
        </button>
      </form>
      {estado.erro && <p role="alert" className="text-sm text-perigo">{estado.erro}</p>}
    </section>
  );
}

function Grupo({ titulo, vazio, tipos, destaque }: { titulo: string; vazio: string; tipos: Tipo[]; destaque?: boolean }) {
  return (
    <div className={`flex flex-col gap-2 rounded-xl p-4 ${destaque ? "bg-alerta-claro/60" : "bg-fundo"}`}>
      <h3 className={`font-bold ${destaque ? "text-alerta" : "text-suave"}`}>{titulo}</h3>
      {tipos.length === 0 ? (
        <p className="text-sm text-suave">{vazio}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {tipos.map((t) => (
            <LinhaDocumento key={t.id} tipo={t} />
          ))}
        </ul>
      )}
    </div>
  );
}

function LinhaDocumento({ tipo }: { tipo: Tipo }) {
  // Mostra a escolha na hora; o servidor confirma e a lista se reorganiza.
  const [obrigatorio, mudar] = useOptimistic(tipo.obrigatorio);

  function escolher(valor: boolean) {
    if (valor === obrigatorio) return;
    const dados = new FormData();
    dados.set("id", tipo.id);
    dados.set("obrigatorio", String(valor));
    startTransition(async () => {
      mudar(valor);
      await alternarObrigatorio(dados);
    });
  }

  return (
    <li className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white px-3 py-2">
      <span className="font-semibold">{tipo.nome}</span>
      <span role="radiogroup" aria-label={`${tipo.nome}: obrigatoriedade`} className="flex rounded-lg border border-[#cfd7e4] p-0.5 text-sm font-semibold">
        <button
          type="button"
          role="radio"
          aria-checked={!obrigatorio}
          onClick={() => escolher(false)}
          className={`rounded-md px-3 py-1.5 ${!obrigatorio ? "bg-marinho text-white" : "text-suave hover:text-marinho"}`}
        >
          Opcional
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={obrigatorio}
          onClick={() => escolher(true)}
          className={`rounded-md px-3 py-1.5 ${obrigatorio ? "bg-alerta text-white" : "text-suave hover:text-alerta"}`}
        >
          Obrigatório
        </button>
      </span>
    </li>
  );
}
