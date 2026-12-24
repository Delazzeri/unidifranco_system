import { sair } from "@/lib/auth/actions";

export function BotaoSair({ className = "" }: { className?: string }) {
  return (
    <form action={sair}>
      <button
        type="submit"
        className={`text-sm font-semibold text-azul hover:text-marinho hover:underline ${className}`}
      >
        Sair
      </button>
    </form>
  );
}
