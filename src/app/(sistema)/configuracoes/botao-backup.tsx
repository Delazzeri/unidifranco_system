"use client";

import { useState } from "react";
import { backupAgora } from "./backup-actions";

export function BotaoBackup() {
  const [fazendo, setFazendo] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null);
  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        disabled={fazendo}
        onClick={async () => {
          setFazendo(true);
          setMsg(null);
          const r = await backupAgora().catch(() => ({ erro: "Não foi possível fazer o backup.", nome: undefined }));
          setFazendo(false);
          setMsg(r.erro ? { ok: false, texto: r.erro } : { ok: true, texto: `Backup salvo no Drive: ${r.nome}` });
        }}
        className="self-start rounded-lg bg-marinho px-4 py-2 text-sm font-medium text-white hover:bg-azul disabled:opacity-60"
      >
        {fazendo ? "Fazendo backup…" : "Fazer backup agora"}
      </button>
      {msg && (
        <p role="status" className={`text-sm ${msg.ok ? "text-sucesso" : "text-perigo"}`}>
          {msg.texto}
        </p>
      )}
    </div>
  );
}
