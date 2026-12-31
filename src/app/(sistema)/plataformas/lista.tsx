"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { avisar } from "@/components/avisos-tela";
import { CampoSenha } from "@/components/campo-senha";
import { IconeWhatsApp } from "@/components/icone-whatsapp";
import { Dica, ICONES, Icone, botaoIconeLista } from "@/components/dica";
import { botaoPrimario, botaoSecundario, campo, painel, rotulo, selo } from "@/components/estilos";
import { createClient } from "@/lib/supabase/client";
import { apagarPlataforma, descartarFoto, salvarPlataforma } from "./actions";

export type Plataforma = {
  id: string;
  nome: string;
  link: string | null;
  email: string | null;
  senha: string | null;
  doisFatores: boolean;
  observacao: string | null;
  suporteEmail: string | null;
  suporteWhatsapp: string | null;
  fotoPath: string | null;
  foto: string | null;
};

const OLHO_FECHADO = "M9.88 9.88a3 3 0 1 0 4.24 4.24M10.73 5.08A10.4 10.4 0 0 1 12 5c6.5 0 10 7 10 7a13.2 13.2 0 0 1-1.67 2.68M6.61 6.61A13.5 13.5 0 0 0 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.39-1.61M2 2l20 20";
const COPIAR = "M8 8h11a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2zM16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3";
const ESCUDO = "M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10zM9 12l2 2 4-4";
const EMAIL = "M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM22 7l-10 6L2 7";

// Número com DDD (10 ou 11 dígitos) ganha o 55 do Brasil; com 12 ou 13, já vem com o código do país.
function linkWhatsApp(numero: string) {
  return `https://api.whatsapp.com/send?phone=${numero.length <= 11 ? `55${numero}` : numero}`;
}

function mascaraTelefone(v: string) {
  const d = v.replace(/\D/g, "").slice(0, 13);
  if (d.length > 11) return d;
  if (d.length <= 2) return d ? `(${d}` : "";
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

const ABRIR = "M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6";

async function copiar(valor: string, oque: string) {
  try {
    await navigator.clipboard.writeText(valor);
    avisar(`${oque} copiado`);
  } catch {
    avisar("Não foi possível copiar");
  }
}

// Reduz a foto para no máximo 512 px (prints e fotos de celular passam fácil de 2 MB).
async function reduzir(arquivo: File): Promise<Blob> {
  const imagem = await createImageBitmap(arquivo);
  const escala = Math.min(1, 512 / Math.max(imagem.width, imagem.height));
  const tela = document.createElement("canvas");
  tela.width = Math.round(imagem.width * escala);
  tela.height = Math.round(imagem.height * escala);
  tela.getContext("2d")?.drawImage(imagem, 0, 0, tela.width, tela.height);
  return new Promise((resolve, reject) => tela.toBlob((b) => (b ? resolve(b) : reject(new Error("imagem"))), "image/webp", 0.85));
}

function Foto({ nome, url, tamanho = "h-14 w-14" }: { nome: string; url: string | null; tamanho?: string }) {
  if (url) {
    // eslint-disable-next-line @next/next/no-img-element -- URL assinada do Storage, muda a cada hora
    return <img src={url} alt="" className={`${tamanho} shrink-0 rounded-xl bg-fundo object-cover`} />;
  }
  const iniciais = nome
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
  return (
    <span aria-hidden="true" className={`${tamanho} flex shrink-0 items-center justify-center rounded-xl bg-azul-claro font-titulo text-lg font-semibold text-azul`}>
      {iniciais}
    </span>
  );
}

export function ListaPlataformas({ itens }: { itens: Plataforma[] }) {
  const [editando, setEditando] = useState<Plataforma | "nova" | null>(null);

  return (
    <>
      <div>
        <button type="button" onClick={() => setEditando("nova")} className={botaoPrimario}>
          <span aria-hidden="true" className="text-xl leading-none">+</span> Nova plataforma
        </button>
      </div>
      {itens.length === 0 ? (
        <p className={`${painel} text-suave`}>Nenhuma plataforma ainda. Use “Nova plataforma” para guardar o primeiro acesso.</p>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {itens.map((p) => (
            <Cartao key={p.id} p={p} editar={() => setEditando(p)} />
          ))}
        </ul>
      )}
      {editando && <Formulario key={editando === "nova" ? "nova" : editando.id} item={editando === "nova" ? null : editando} fechar={() => setEditando(null)} />}
    </>
  );
}

function Linha({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-9 items-center gap-3">
      <dt className="w-16 shrink-0 text-sm font-semibold text-suave">{titulo}</dt>
      <dd className="flex min-w-0 flex-1 items-center gap-1">{children}</dd>
    </div>
  );
}

function Cartao({ p, editar }: { p: Plataforma; editar: () => void }) {
  const router = useRouter();
  const [verSenha, setVerSenha] = useState(false);
  const [ocupado, iniciar] = useTransition();

  return (
    <li className={`${painel} group flex flex-col gap-3`}>
      <div className="flex items-start gap-3">
        <Foto nome={p.nome} url={p.foto} />
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-titulo text-lg font-semibold text-marinho">{p.nome}</h2>
          {p.doisFatores ? (
            <span className={`${selo} mt-1 inline-flex items-center gap-1 bg-azul-claro text-azul`}>
              <Icone d={ESCUDO} className="h-4 w-4" /> Dois fatores
            </span>
          ) : (
            <span className={`${selo} mt-1 bg-fundo text-suave`}>Sem dois fatores</span>
          )}
        </div>
        <div className="flex shrink-0">
          <span className="acoes-hover flex">
            <Dica texto="Alterar">
              <button type="button" onClick={editar} aria-label={`Alterar ${p.nome}`} className={botaoIconeLista}>
                <Icone d={ICONES.lapis} />
              </button>
            </Dica>
            <Dica texto="Excluir">
              <button
                type="button"
                disabled={ocupado}
                aria-label={`Excluir ${p.nome}`}
                onClick={() => {
                  if (!confirm(`Excluir a plataforma “${p.nome}”? O e-mail e a senha guardados somem junto.`)) return;
                  iniciar(async () => {
                    const r = await apagarPlataforma(p.id);
                    if (r.erro) return avisar(r.erro);
                    avisar("Plataforma excluída");
                    router.refresh();
                  });
                }}
                className={`${botaoIconeLista} hover:text-perigo`}
              >
                <Icone d={ICONES.lixeira} />
              </button>
            </Dica>
          </span>
          {p.suporteWhatsapp && (
            <Dica texto="Suporte no WhatsApp">
              <a href={linkWhatsApp(p.suporteWhatsapp)} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp do suporte de ${p.nome}`} className={botaoIconeLista}>
                <IconeWhatsApp className="h-5 w-5" />
              </a>
            </Dica>
          )}
          {p.suporteEmail && (
            <Dica texto={`Suporte: ${p.suporteEmail}`}>
              <a href={`mailto:${p.suporteEmail}`} aria-label={`E-mail do suporte de ${p.nome}`} className={botaoIconeLista}>
                <Icone d={EMAIL} />
              </a>
            </Dica>
          )}
        </div>
      </div>

      <dl className="flex flex-col">
        <Linha titulo="Link">
          {p.link ? (
            <a href={p.link} target="_blank" rel="noopener noreferrer" className="inline-flex min-w-0 items-center gap-1.5 font-semibold text-azul hover:underline">
              <span className="truncate">{p.link.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}</span>
              <Icone d={ABRIR} className="h-4 w-4 shrink-0" />
            </a>
          ) : (
            <span className="text-suave">—</span>
          )}
        </Linha>
        <Linha titulo="E-mail">
          {p.email ? (
            <>
              <span className="truncate">{p.email}</span>
              <Dica texto="Copiar e-mail">
                <button type="button" onClick={() => copiar(p.email!, "E-mail")} aria-label="Copiar e-mail" className={botaoIconeLista}>
                  <Icone d={COPIAR} className="h-4.5 w-4.5" />
                </button>
              </Dica>
            </>
          ) : (
            <span className="text-suave">—</span>
          )}
        </Linha>
        <Linha titulo="Senha">
          {p.senha ? (
            <>
              {verSenha ? (
                <code className="truncate rounded bg-fundo px-2 py-0.5 font-mono">{p.senha}</code>
              ) : (
                <span aria-hidden="true">••••••••</span>
              )}
              <Dica texto={verSenha ? "Esconder senha" : "Ver senha"}>
                <button type="button" onClick={() => setVerSenha((v) => !v)} aria-label={verSenha ? "Esconder senha" : "Ver senha"} aria-pressed={verSenha} className={botaoIconeLista}>
                  <Icone d={verSenha ? OLHO_FECHADO : ICONES.olho} className="h-4.5 w-4.5" />
                </button>
              </Dica>
              <Dica texto="Copiar senha">
                <button type="button" onClick={() => copiar(p.senha!, "Senha")} aria-label="Copiar senha" className={botaoIconeLista}>
                  <Icone d={COPIAR} className="h-4.5 w-4.5" />
                </button>
              </Dica>
            </>
          ) : (
            <span className="text-suave">—</span>
          )}
        </Linha>
      </dl>
      {p.observacao && <p className="rounded-xl bg-fundo px-3 py-2 text-[15px] whitespace-pre-line text-[#2a3352]">{p.observacao}</p>}
    </li>
  );
}

function Formulario({ item, fechar }: { item: Plataforma | null; fechar: () => void }) {
  const router = useRouter();
  const dialogo = useRef<HTMLDialogElement>(null);
  const entrada = useRef<HTMLInputElement>(null);
  const salvou = useRef(false);
  const [foto, setFoto] = useState<{ path: string | null; url: string | null }>({ path: item?.fotoPath ?? null, url: item?.foto ?? null });
  const [enviandoFoto, setEnviandoFoto] = useState(false);
  const [whats, setWhats] = useState(mascaraTelefone(item?.suporteWhatsapp ?? ""));
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, iniciar] = useTransition();
  const fotoNova = useRef<string | null>(null);

  useEffect(() => {
    dialogo.current?.showModal();
  }, []);

  function aoFechar() {
    // Foto enviada e não salva: apaga do Storage para não ficar perdida.
    if (!salvou.current && fotoNova.current) void descartarFoto(fotoNova.current);
    fechar();
  }

  async function escolherFoto(arquivo: File) {
    if (!/^image\//.test(arquivo.type)) return setErro("Escolha uma imagem (JPG, PNG ou WEBP).");
    setErro(null);
    setEnviandoFoto(true);
    try {
      const blob = await reduzir(arquivo);
      const caminho = `${crypto.randomUUID()}.webp`;
      const { error } = await createClient().storage.from("plataformas").upload(caminho, blob, { contentType: "image/webp" });
      if (error) throw error;
      if (fotoNova.current) void descartarFoto(fotoNova.current);
      fotoNova.current = caminho;
      setFoto({ path: caminho, url: URL.createObjectURL(blob) });
    } catch {
      setErro("Não foi possível enviar a foto.");
    } finally {
      setEnviandoFoto(false);
    }
  }

  return (
    <dialog
      ref={dialogo}
      onClose={aoFechar}
      onClick={(e) => e.target === dialogo.current && dialogo.current?.close()}
      className="m-auto w-[min(100%-2rem,36rem)] rounded-2xl p-0 backdrop:bg-marinho/30"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          setErro(null);
          iniciar(async () => {
            const r = await salvarPlataforma(fd);
            if (r.erro) return setErro(r.erro);
            salvou.current = true;
            if (fotoNova.current && fotoNova.current !== fd.get("foto_path")) void descartarFoto(fotoNova.current);
            avisar(item ? "Salvo" : "Plataforma adicionada");
            router.refresh();
            dialogo.current?.close();
          });
        }}
        className="flex max-h-[85dvh] flex-col gap-4 overflow-y-auto p-5"
      >
        <h2 className="font-titulo text-lg font-semibold text-marinho">{item ? "Alterar plataforma" : "Nova plataforma"}</h2>
        {item && <input type="hidden" name="id" value={item.id} />}
        <input type="hidden" name="foto_path" value={foto.path ?? ""} />

        <div className="flex items-center gap-4">
          <Foto nome={item?.nome ?? "?"} url={foto.url} tamanho="h-16 w-16" />
          <div className="flex flex-wrap gap-2">
            <input
              ref={entrada}
              type="file"
              hidden
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void escolherFoto(f);
                e.target.value = "";
              }}
            />
            <button type="button" onClick={() => entrada.current?.click()} disabled={enviandoFoto} className={botaoSecundario}>
              {enviandoFoto ? "Enviando…" : foto.path ? "Trocar foto" : "Escolher foto"}
            </button>
            {foto.path && (
              <button type="button" onClick={() => setFoto({ path: null, url: null })} className="px-2 font-semibold text-suave hover:text-perigo">
                Remover
              </button>
            )}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className={`${rotulo} sm:col-span-2`}>
            Nome *
            <input name="nome" required maxLength={120} defaultValue={item?.nome} className={campo} autoComplete="off" autoFocus />
          </label>
          <label className={`${rotulo} sm:col-span-2`}>
            Link da plataforma
            <input name="link" maxLength={500} defaultValue={item?.link ?? ""} placeholder="www.exemplo.com.br" inputMode="url" className={campo} autoComplete="off" />
          </label>
          <label className={rotulo}>
            E-mail
            <input name="email" maxLength={200} defaultValue={item?.email ?? ""} inputMode="email" className={campo} autoComplete="off" autoCapitalize="off" spellCheck={false} />
          </label>
          <label className={rotulo}>
            Senha
            <CampoSenha name="senha" maxLength={200} defaultValue={item?.senha ?? ""} semSalvar placeholder="Opcional" className={campo} />
          </label>
          <p className="-mb-2 text-sm font-bold text-marinho sm:col-span-2">Contato do suporte</p>
          <label className={rotulo}>
            E-mail do suporte
            <input name="suporte_email" maxLength={200} defaultValue={item?.suporteEmail ?? ""} inputMode="email" className={campo} autoComplete="off" autoCapitalize="off" spellCheck={false} />
          </label>
          <label className={rotulo}>
            WhatsApp do suporte
            <input
              name="suporte_whatsapp"
              inputMode="tel"
              value={whats}
              onChange={(e) => setWhats(mascaraTelefone(e.target.value))}
              placeholder="(51) 99999-9999"
              className={campo}
              autoComplete="off"
            />
          </label>
          <label className="flex items-center gap-3 text-[15px] font-semibold text-[#33405f] sm:col-span-2">
            <input type="checkbox" name="dois_fatores" defaultChecked={item?.doisFatores} className="h-5 w-5 accent-marinho" />
            Tem autenticação de dois fatores
          </label>
          <label className={`${rotulo} sm:col-span-2`}>
            Observação
            <textarea
              name="observacao"
              maxLength={2000}
              rows={3}
              defaultValue={item?.observacao ?? ""}
              placeholder="Ex.: o código chega no celular da Glores"
              className={`${campo} h-auto py-2`}
            />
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
          <button type="submit" disabled={salvando || enviandoFoto} className={botaoPrimario}>
            {salvando ? "Salvando…" : "Salvar"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
