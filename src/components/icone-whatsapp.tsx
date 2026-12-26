import Image from "next/image";
import whatsapp from "../../public/icones/whatsapp.png";

// Ícone oficial do WhatsApp (redondo). Decorativo: o texto/aria-label fica no botão.
export function IconeWhatsApp({ className = "h-6 w-6" }: { className?: string }) {
  return <Image src={whatsapp} alt="" aria-hidden="true" className={className} />;
}
