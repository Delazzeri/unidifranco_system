"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { CampoSenha } from "@/components/campo-senha";
import { botaoPrimario, campo } from "@/components/estilos";

// Janela que pede a senha de acesso ao sistema de quem está usando (para ver ou trocar a senha da plataforma de um
// aluno, ou cancelar boletos). `confirmar` devolve null quando deu certo ou a mensagem de erro para mostrar. Vai direto para o <body>
// (portal): na edição ela fica dentro do formulário da matrícula, e formulário dentro de formulário não funciona.
export function PedirSenhaAcesso({
  aberta,
  aoFechar,
  confirmar,
  titulo = "Confirme sua senha",
  botao = "Confirmar",
  texto = "Para ver ou alterar a senha do aluno na plataforma, digite a senha que você usa para entrar no sistema.",
}: {
  titulo?: string;
  botao?: string;
  texto?: string;
  aberta: boolean;
  aoFechar: () => void;
  confirmar: (senha: string) => Promise<string | null>;
}) {
  const janela = useRef<HTMLDialogElement>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [conferindo, setConferindo] = useState(false);

  const noNavegador = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  useEffect(() => {
    const d = janela.current;
    if (!d) return;
    if (aberta && !d.open) d.showModal();
    if (!aberta && d.open) d.close();
  }, [aberta, noNavegador]);

  if (!noNavegador) return null;
  return createPortal(
    <dialog
      ref={janela}
      onClose={() => {
        setErro(null);
        aoFechar();
      }}
      className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-2xl bg-white p-0 text-tinta shadow-2xl backdrop:bg-marinho/30"
    >
      <form
        className="flex flex-col gap-3 p-5"
        onSubmit={async (e) => {
          e.preventDefault();
          const formulario = e.currentTarget;
          const senha = String(new FormData(formulario).get("senha_acesso") ?? "");
          setConferindo(true);
          const problema = await confirmar(senha).catch(() => "Não foi possível conferir. Tente de novo.");
          setConferindo(false);
          if (problema) return setErro(problema);
          formulario.reset();
          janela.current?.close();
        }}
      >
        <h2 className="font-titulo text-lg font-semibold text-marinho">{titulo}</h2>
        <p className="text-[15px] text-suave">
          {texto}
        </p>
        {aberta && <CampoSenha name="senha_acesso" required autoFocus semSalvar aria-label="Sua senha de acesso" className={campo} />}
        {erro && (
          <p role="alert" className="text-sm font-semibold text-perigo">
            {erro}
          </p>
        )}
        <div className="mt-1 flex justify-end gap-2">
          <button type="button" onClick={() => janela.current?.close()} className="rounded-xl px-4 py-2.5 font-semibold text-suave hover:bg-fundo">
            {botao === "Confirmar" ? "Cancelar" : "Voltar"}
          </button>
          <button type="submit" disabled={conferindo} className={botaoPrimario}>
            {conferindo ? "Conferindo…" : botao}
          </button>
        </div>
      </form>
    </dialog>,
    document.body,
  );
}
