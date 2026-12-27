import type { Metadata, Viewport } from "next";
import { Poppins, Source_Sans_3 } from "next/font/google";
import "./globals.css";

const texto = Source_Sans_3({
  variable: "--font-texto",
  subsets: ["latin"],
});

const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["500", "600"],
});

export const metadata: Metadata = {
  title: { default: "UniDiFranco", template: "%s | UniDiFranco" },
  description: "Sistema interno de gestão de alunos",
  // Sistema interno: fora dos buscadores (também há robots.txt e X-Robots-Tag em next.config.ts).
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: { index: false, follow: false, noimageindex: true, "max-snippet": 0, "max-image-preview": "none" },
  },
  // Instalado no iPhone (Tela de Início): nome e ícone do app.
  appleWebApp: { capable: true, title: "UniDiFranco", statusBarStyle: "default" },
  icons: { apple: "/icones/apple-touch-icon.png" },
};

export const viewport: Viewport = { themeColor: "#ffffff" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="pt-BR"
      className={`${texto.variable} ${poppins.variable} h-full antialiased`}
    >
      <body className="min-h-full">{children}</body>
    </html>
  );
}
