"use client";

import { useAvisoAoSalvar } from "@/components/avisos-tela";
import { useActionState, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { CampoSenha } from "@/components/campo-senha";
import { Avatar } from "@/components/avatar";
import { botaoPrimario, botaoSecundario, campo, painel, rotulo, tituloPainel } from "@/components/estilos";
import { salvarFoto, salvarNome, trocarEmail, trocarSenha, type Resultado } from "./actions";

const inicial: Resultado = { erro: null };

function Mensagem({ r }: { r: Resultado }) {
  useAvisoAoSalvar(r, r.ok, r.ok ?? "");
  if (r.erro) return <p role="alert" className="text-sm font-semibold text-perigo">{r.erro}</p>;
  return null;
}

// Reduz a foto para no máximo 512 px (fotos de celular passam fácil de 2 MB).
async function reduzir(arquivo: File): Promise<Blob> {
  const imagem = await createImageBitmap(arquivo);
  const escala = Math.min(1, 512 / Math.max(imagem.width, imagem.height));
  const tela = document.createElement("canvas");
  tela.width = Math.round(imagem.width * escala);
  tela.height = Math.round(imagem.height * escala);
  tela.getContext("2d")?.drawImage(imagem, 0, 0, tela.width, tela.height);
  return new Promise((resolve, reject) =>
    tela.toBlob((b) => (b ? resolve(b) : reject(new Error("imagem"))), "image/webp", 0.85),
  );
}

export function FormFoto({ id, nome, foto }: { id: string; nome: string; foto: string | null }) {
  const entrada = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [r, setR] = useState<Resultado>(inicial);
  const [ocupado, iniciar] = useTransition();

  function enviar(arquivo: File) {
    if (!/^image\//.test(arquivo.type)) return setR({ erro: "Escolha uma imagem (JPG, PNG ou WEBP)." });
    iniciar(async () => {
      try {
        const blob = await reduzir(arquivo);
        const caminho = `${id}/${Date.now()}.webp`;
        const { error } = await createClient().storage.from("avatares").upload(caminho, blob, { contentType: "image/webp" });
        if (error) return setR({ erro: "Não foi possível enviar a foto." });
        setR(await salvarFoto(caminho));
        router.refresh();
      } catch {
        setR({ erro: "Não foi possível ler essa imagem." });
      }
    });
  }

  return (
    <section className={`${painel} flex flex-col gap-4`}>
      <h2 className={tituloPainel}>Foto de perfil</h2>
      <div className="flex flex-wrap items-center gap-5">
        <Avatar nome={nome} foto={foto} tamanho={88} className="ring-4 ring-fundo" />
        <div className="flex flex-wrap gap-2">
          <input
            ref={entrada}
            type="file"
            hidden
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) enviar(f);
              e.target.value = "";
            }}
          />
          <button type="button" onClick={() => entrada.current?.click()} disabled={ocupado} className={botaoPrimario}>
            {ocupado ? "Enviando…" : foto ? "Trocar foto" : "Enviar foto"}
          </button>
          {foto && (
            <button
              type="button"
              disabled={ocupado}
              onClick={() =>
                iniciar(async () => {
                  setR(await salvarFoto(null));
                  router.refresh();
                })
              }
              className={botaoSecundario}
            >
              Remover
            </button>
          )}
        </div>
      </div>
      <p className="text-sm text-suave">Sem foto, aparecem as suas iniciais. A imagem é reduzida automaticamente.</p>
      <Mensagem r={r} />
    </section>
  );
}

export function FormNome({ nome }: { nome: string }) {
  const [r, acao, salvando] = useActionState(salvarNome, inicial);
  return (
    <form action={acao} className={`${painel} flex flex-col gap-4`}>
      <h2 className={tituloPainel}>Nome</h2>
      <label className={rotulo}>
        Como aparece no sistema e no registro de atividades
        <input name="nome" defaultValue={nome} required minLength={2} maxLength={120} className={campo} />
      </label>
      <Mensagem r={r} />
      <button type="submit" disabled={salvando} className={`${botaoPrimario} self-start`}>
        {salvando ? "Salvando…" : "Salvar nome"}
      </button>
    </form>
  );
}

export function FormEmail({ email }: { email: string }) {
  const [r, acao, salvando] = useActionState(trocarEmail, inicial);
  return (
    <form action={acao} className={`${painel} flex flex-col gap-4`}>
      <div>
        <h2 className={tituloPainel}>E-mail de acesso</h2>
        <p className="text-suave">
          Atual: <b className="text-tinta">{email}</b>
        </p>
      </div>
      <label className={rotulo}>
        Novo e-mail
        <input name="email" type="email" required maxLength={150} autoComplete="email" className={campo} />
      </label>
      <Mensagem r={r} />
      <button type="submit" disabled={salvando} className={`${botaoPrimario} self-start`}>
        {salvando ? "Enviando…" : "Trocar e-mail"}
      </button>
    </form>
  );
}

export function FormSenha() {
  const [r, acao, salvando] = useActionState(trocarSenha, inicial);
  return (
    <form action={acao} className={`${painel} flex flex-col gap-4`}>
      <h2 className={tituloPainel}>Senha</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={rotulo}>
          Nova senha
          <CampoSenha name="senha" required minLength={8} autoComplete="new-password" className={campo} />
        </label>
        <label className={rotulo}>
          Repita a nova senha
          <CampoSenha name="repetir" required minLength={8} autoComplete="new-password" className={campo} />
        </label>
      </div>
      <p className="text-sm text-suave">Ao menos 8 caracteres. Se você entra só com o Google, isto cria uma senha.</p>
      <Mensagem r={r} />
      <button type="submit" disabled={salvando} className={`${botaoPrimario} self-start`}>
        {salvando ? "Salvando…" : "Trocar senha"}
      </button>
    </form>
  );
}
