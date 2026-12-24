import Image from "next/image";

function iniciais(nome: string) {
  const partes = nome.trim().split(/\s+/);
  return ((partes[0]?.[0] ?? "") + (partes.length > 1 ? partes[partes.length - 1][0] : "")).toUpperCase();
}

// Foto do usuário (URL assinada do Storage) ou, sem foto, as iniciais.
export function Avatar({ nome, foto, tamanho = 40, className = "" }: { nome: string; foto: string | null; tamanho?: number; className?: string }) {
  return (
    <span
      aria-hidden="true"
      style={{ width: tamanho, height: tamanho, fontSize: Math.round(tamanho * 0.36) }}
      className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-azul font-bold text-white ${className}`}
    >
      {foto ? <Image src={foto} alt="" fill unoptimized sizes={`${tamanho}px`} className="object-cover" /> : iniciais(nome)}
    </span>
  );
}
