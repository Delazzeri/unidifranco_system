"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CampoData } from "@/components/campo-data";
import { avisar } from "@/components/avisos-tela";
import { Dica, ICONES, Icone, botaoIconeLista } from "@/components/dica";
import { IconeWhatsApp } from "@/components/icone-whatsapp";
import { botaoPrimario, botaoSecundario, campo, painel, rotulo, selo } from "@/components/estilos";
import { formatarData, formatarTelefone } from "@/lib/formatos";
import { apagarInteressado, mudarSituacao, salvarInteressado } from "./actions";

export type Interessado = {
  id: string;
  nome: string;
  telefone: string | null;
  cursoId: string | null;
  origemId: string | null;
  vendedorId: string | null;
  curso: string | null;
  origem: string | null;
  vendedor: string | null;
  observacao: string | null;
  retorno: string | null;
  situacao: "novo" | "conversa" | "matriculou" | "desistiu";
  motivo: string | null;
  alunoId: string | null;
  criadoEm: string;
  autor: string | null;
};
type Opcao = { id: string; nome: string };

const SITUACAO: Record<Interessado["situacao"], { rotulo: string; cor: string }> = {
  novo: { rotulo: "Novo", cor: "bg-azul-claro text-azul" },
  conversa: { rotulo: "Em conversa", cor: "bg-alerta-claro text-alerta" },
  matriculou: { rotulo: "Matriculou", cor: "bg-sucesso-claro text-sucesso" },
  desistiu: { rotulo: "Desistiu", cor: "bg-fundo text-suave" },
};

function mascaraTelefone(v: string) {
  const d = v.replace(/\D/g, "").slice(0, 11);
  if (d.length <= 2) return d ? `(${d}` : "";
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

function primeiroNome(nome: string) {
  const p = nome.trim().split(/\s+/)[0] ?? "";
  return p.charAt(0).toUpperCase() + p.slice(1).toLowerCase();
}

function linkWhatsApp(i: Interessado) {
  const d = (i.telefone ?? "").replace(/\D/g, "");
  if (d.length < 10) return null;
  const texto = `Olá, ${primeiroNome(i.nome)}! Aqui é da UniDiFranco.`;
  return `https://api.whatsapp.com/send?phone=55${d}&text=${encodeURIComponent(texto)}`;
}

export function ListaInteressados({
  itens,
  hoje,
  abrir,
  vazio,
  cursos,
  origens,
  vendedores,
}: {
  itens: Interessado[];
  hoje: string;
  abrir: string | null;
  vazio: string;
  cursos: Opcao[];
  origens: Opcao[];
  vendedores: Opcao[];
}) {
  const router = useRouter();
  // null = fechado; "novo" = incluir; senão o interessado sendo alterado.
  const [editando, setEditando] = useState<Interessado | "novo" | null>(() => itens.find((i) => i.id === abrir) ?? null);
  const [pendente, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);

  function agir(acao: () => Promise<{ erro: string | null }>, ok: string) {
    setErro(null);
    iniciar(async () => {
      const r = await acao();
      if (r.erro) return setErro(r.erro);
      avisar(ok);
      router.refresh();
    });
  }

  return (
    <>
      <div>
        <button type="button" onClick={() => setEditando("novo")} className={botaoPrimario}>
          <span aria-hidden="true" className="text-xl leading-none">+</span> Novo interessado
        </button>
      </div>
      {erro && (
        <p role="alert" className="font-semibold text-perigo">
          {erro}
        </p>
      )}
      {itens.length === 0 ? (
        <p className={`${painel} text-suave`}>{vazio}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-[#eef1f6] rounded-2xl bg-white">
          {itens.map((i) => {
            const aberto = i.situacao === "novo" || i.situacao === "conversa";
            const wa = linkWhatsApp(i);
            const detalhes = [i.curso, i.origem, i.vendedor && `Vendedor: ${i.vendedor}`].filter(Boolean).join(" · ");
            return (
              <li key={i.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:gap-4 sm:px-5">
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{i.nome}</span>
                    <span className={`${selo} ${SITUACAO[i.situacao].cor}`}>{SITUACAO[i.situacao].rotulo}</span>
                    {aberto && i.retorno && (
                      <span className={`text-sm font-semibold ${i.retorno < hoje ? "text-perigo" : i.retorno === hoje ? "text-alerta" : "text-suave"}`}>
                        {i.retorno < hoje ? `Falar desde ${formatarData(i.retorno).slice(0, 5)}` : i.retorno === hoje ? "Falar hoje" : `Falar em ${formatarData(i.retorno).slice(0, 5)}`}
                      </span>
                    )}
                  </p>
                  <p className="text-sm text-suave">
                    {[i.telefone && formatarTelefone(i.telefone), detalhes].filter(Boolean).join(" · ") || "Sem curso informado"}
                  </p>
                  {(i.observacao || (i.situacao === "desistiu" && i.motivo)) && (
                    <p className="line-clamp-2 text-sm text-[#33405f]">
                      {i.situacao === "desistiu" && i.motivo ? `Motivo: ${i.motivo}` : i.observacao}
                    </p>
                  )}
                  <p className="text-xs text-suave">
                    Anotado em {formatarData(i.criadoEm.slice(0, 10))}
                    {i.autor ? ` por ${i.autor}` : ""}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1 self-end sm:self-center">
                  {wa && (
                    <Dica texto="WhatsApp">
                      <a href={wa} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp de ${i.nome}`} className={botaoIconeLista}>
                        <IconeWhatsApp className="h-5 w-5" />
                      </a>
                    </Dica>
                  )}
                  {aberto && (
                    <Dica texto="Matricular">
                      <Link href={`/alunos/novo?interessado=${i.id}`} aria-label={`Matricular ${i.nome}`} className={botaoIconeLista}>
                        <Icone d={ICONES.matricular} />
                      </Link>
                    </Dica>
                  )}
                  {i.alunoId && (
                    <Dica texto="Abrir ficha">
                      <Link href={`/alunos/${i.alunoId}`} aria-label={`Abrir a ficha de ${i.nome}`} className={botaoIconeLista}>
                        <Icone d={ICONES.pdf} />
                      </Link>
                    </Dica>
                  )}
                  {i.situacao !== "matriculou" && (
                    <Dica texto="Alterar">
                      <button type="button" onClick={() => setEditando(i)} aria-label={`Alterar ${i.nome}`} className={botaoIconeLista}>
                        <Icone d={ICONES.lapis} />
                      </button>
                    </Dica>
                  )}
                  {aberto ? (
                    <Dica texto="Desistiu">
                      <button
                        type="button"
                        disabled={pendente}
                        aria-label={`${i.nome} desistiu`}
                        onClick={() => {
                          const motivo = window.prompt(`${i.nome} desistiu. Motivo (opcional):`);
                          if (motivo === null) return;
                          agir(() => mudarSituacao(i.id, "desistiu", motivo), "Marcado como desistiu");
                        }}
                        className={`${botaoIconeLista} text-suave hover:bg-perigo-claro hover:text-perigo`}
                      >
                        <Icone d={ICONES.desistir} />
                      </button>
                    </Dica>
                  ) : i.situacao === "desistiu" ? (
                    <Dica texto="Reabrir">
                      <button
                        type="button"
                        disabled={pendente}
                        aria-label={`Reabrir ${i.nome}`}
                        onClick={() => agir(() => mudarSituacao(i.id, "conversa"), "Reaberto")}
                        className={botaoIconeLista}
                      >
                        <Icone d={ICONES.reabrir} />
                      </button>
                    </Dica>
                  ) : null}
                  {i.situacao !== "matriculou" && (
                    <Dica texto="Apagar">
                      <button
                        type="button"
                        disabled={pendente}
                        aria-label={`Apagar ${i.nome}`}
                        onClick={() => {
                          if (!window.confirm(`Apagar ${i.nome} da lista de interessados?`)) return;
                          agir(() => apagarInteressado(i.id), "Apagado");
                        }}
                        className={`${botaoIconeLista} text-suave hover:bg-perigo-claro hover:text-perigo`}
                      >
                        <Icone d={ICONES.lixeira} />
                      </button>
                    </Dica>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {editando && (
        <FormInteressado
          key={editando === "novo" ? "novo" : editando.id}
          item={editando === "novo" ? null : editando}
          hoje={hoje}
          cursos={cursos}
          origens={origens}
          vendedores={vendedores}
          fechar={() => {
            setEditando(null);
            if (abrir) router.replace("/interessados", { scroll: false });
          }}
        />
      )}
    </>
  );
}

function FormInteressado({
  item,
  hoje,
  cursos,
  origens,
  vendedores,
  fechar,
}: {
  item: Interessado | null;
  hoje: string;
  cursos: Opcao[];
  origens: Opcao[];
  vendedores: Opcao[];
  fechar: () => void;
}) {
  const router = useRouter();
  const dialogo = useRef<HTMLDialogElement>(null);
  const [telefone, setTelefone] = useState(mascaraTelefone(item?.telefone ?? ""));
  const [situacao, setSituacao] = useState<Interessado["situacao"]>(item?.situacao ?? "novo");
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, iniciar] = useTransition();

  useEffect(() => {
    dialogo.current?.showModal();
  }, []);

  return (
    <dialog
      ref={dialogo}
      onClose={fechar}
      onClick={(e) => e.target === dialogo.current && dialogo.current?.close()}
      className="m-auto w-[min(100%-2rem,36rem)] rounded-2xl p-0 backdrop:bg-marinho/30"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          setErro(null);
          iniciar(async () => {
            const r = await salvarInteressado(fd);
            if (r.erro) return setErro(r.erro);
            avisar(item ? "Salvo" : "Interessado anotado");
            router.refresh();
            dialogo.current?.close();
          });
        }}
        className="flex max-h-[85dvh] flex-col gap-4 overflow-y-auto p-5"
      >
        <h2 className="font-titulo text-lg font-semibold text-marinho">{item ? "Alterar interessado" : "Novo interessado"}</h2>
        {item && <input type="hidden" name="id" value={item.id} />}
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={`${rotulo} sm:col-span-2`}>
            Nome *
            <input name="nome" required minLength={2} maxLength={150} defaultValue={item?.nome} className={campo} autoComplete="off" autoFocus />
          </label>
          <label className={rotulo}>
            WhatsApp
            <input
              name="telefone"
              inputMode="tel"
              pattern="\(\d{2}\) \d{4,5}-\d{4}"
              title="DDD + número"
              value={telefone}
              onChange={(e) => setTelefone(mascaraTelefone(e.target.value))}
              className={campo}
            />
          </label>
          <label className={rotulo}>
            Curso de interesse
            <select name="curso_id" defaultValue={item?.cursoId ?? ""} className={campo}>
              <option value="">Não sabe ainda</option>
              {cursos.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
            </select>
          </label>
          <label className={rotulo}>
            Como conheceu
            <select name="origem_id" defaultValue={item?.origemId ?? ""} className={campo}>
              <option value="">Não informado</option>
              {origens.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
            </select>
          </label>
          <label className={rotulo}>
            Vendedor
            <select name="vendedor_id" defaultValue={item?.vendedorId ?? ""} className={campo}>
              <option value="">Não informado</option>
              {vendedores.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
            </select>
          </label>
          {item && (
            <label className={rotulo}>
              Situação
              <select name="situacao" value={situacao} onChange={(e) => setSituacao(e.target.value as Interessado["situacao"])} className={campo}>
                <option value="novo">Novo</option>
                <option value="conversa">Em conversa</option>
                <option value="desistiu">Desistiu</option>
              </select>
            </label>
          )}
          {situacao === "desistiu" ? (
            <label className={rotulo}>
              Motivo
              <input name="motivo" maxLength={200} defaultValue={item?.motivo ?? ""} placeholder="Ex.: achou caro" className={campo} />
            </label>
          ) : (
            <label className={rotulo}>
              Falar de novo em
              <CampoData name="retorno_em" defaultValue={item?.retorno ?? undefined} min={item?.retorno && item.retorno < hoje ? undefined : hoje} className={campo} />
              <span className="text-xs font-normal text-suave">No dia, aparece no sino com o WhatsApp.</span>
            </label>
          )}
          <label className={`${rotulo} sm:col-span-2`}>
            Observação
            <textarea name="observacao" maxLength={1000} rows={3} defaultValue={item?.observacao ?? ""} className={`${campo} h-auto py-2`} />
          </label>
        </div>
        {erro && (
          <p role="alert" className="font-semibold text-perigo">
            {erro}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={() => dialogo.current?.close()} className={botaoSecundario}>
            Cancelar
          </button>
          <button type="submit" disabled={salvando} className={botaoPrimario}>
            {salvando ? "Salvando…" : "Salvar"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
