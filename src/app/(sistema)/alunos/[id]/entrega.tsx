import { painel, tituloPainel } from "@/components/estilos";
import { formatarData } from "@/lib/formatos";
import type { Database } from "@/lib/supabase/database.types";
import { EnviarDrive, RemoverArquivo } from "./enviar-drive";

// Entrega do certificado (fotos com o certificado, certificado e termo de imagem). Fica em "Atualizar situação"
// (/alunos/[id]/editar?parte=situacao), junto das datas do certificado.
export type ArquivoEntrega = Pick<Database["public"]["Tables"]["fotos_entrega"]["Row"], "id" | "drive_file_id" | "nome_arquivo" | "enviado_em" | "tipo">;

export function EntregaCertificado({ alunoId, fotos, drivePronto }: { alunoId: string; fotos: ArquivoEntrega[]; drivePronto: boolean }) {
  return (
    <section id="entrega" className={`${painel} flex scroll-mt-20 flex-col gap-4`}>
      <h2 className={tituloPainel}>Entrega do certificado</h2>
      {!drivePronto && (
        <p className="rounded-xl bg-alerta-claro p-3 text-sm text-alerta">
          Os arquivos são guardados na pasta do aluno no Google Drive, que não está configurado neste servidor.
        </p>
      )}
      {(
        [
          { tipo: "foto", titulo: "Fotos com o certificado", botao: "Enviar fotos" },
          { tipo: "certificado", titulo: "Certificado", botao: "Enviar certificado" },
          { tipo: "termo", titulo: "Termo de autorização de imagem", botao: "Enviar termo" },
        ] as const
      ).map((g) => {
        const lista = fotos.filter((f) => f.tipo === g.tipo);
        return (
          <div key={g.tipo} className="flex flex-col gap-2 border-t border-[#eef1f6] pt-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-semibold">
                {g.titulo} {lista.length > 0 && <span className="font-normal text-suave">({lista.length})</span>}
              </h3>
              {drivePronto && <EnviarDrive alunoId={alunoId} destino={g.tipo} rotulo={g.botao} varios icone />}
            </div>
            {lista.length === 0 ? (
              // Só avisa quando importa: fotos sem o termo não podem ir para as redes.
              g.tipo === "termo" &&
              fotos.some((f) => f.tipo === "foto") && (
                <p className="text-sm font-semibold text-alerta">Sem termo: não divulgar as fotos nas redes sociais.</p>
              )
            ) : (
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {lista.map((f) => (
                  <li key={f.id} className="group relative">
                    <a
                      href={`https://drive.google.com/file/d/${f.drive_file_id}/view`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex h-full flex-col gap-1 rounded-xl bg-fundo p-3 pr-11 hover:bg-azul-claro"
                    >
                      <span className="truncate font-semibold">{f.nome_arquivo}</span>
                      <span className="text-sm text-suave">{formatarData(f.enviado_em)}</span>
                    </a>
                    <span className="acoes-hover absolute top-1 right-1">
                      <RemoverArquivo alunoId={alunoId} origem="entrega" id={f.id} nome={f.nome_arquivo} />
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      })}
    </section>
  );
}
