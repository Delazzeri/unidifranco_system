import { sair } from "@/lib/auth/actions";

export function BotaoSair() {
  return (
    <form action={sair}>
      <button
        type="submit"
        className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-200"
      >
        Sair
      </button>
    </form>
  );
}
