import type { Metadata, Viewport } from "next";
import { Big_Shoulders_Display, Instrument_Sans } from "next/font/google";
import "./globals.css";
import { SiteBackground } from "@/components/SiteBackground";
import { IdiomaProvider } from "@/components/i18n/IdiomaProvider";
import { idiomaAtual } from "@/lib/i18n/servidor";

/* Títulos com cara de placa de estádio; texto limpo. Os números de placar usam o LED em SVG. */
const titulo = Big_Shoulders_Display({ subsets: ["latin"], weight: ["700", "800", "900"], variable: "--fonte-titulo" });
const texto = Instrument_Sans({ subsets: ["latin"], variable: "--fonte-texto" });

export const metadata: Metadata = {
  title: "Palpito",
  description: "O bolão do Brasileirão da comunidade: palpites, quiz e eventos no Discord e na web.",
};

export const viewport: Viewport = {
  themeColor: "#05110C",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const idioma = idiomaAtual();
  return (
    <html lang={idioma === "en" ? "en" : "pt-BR"} className={`${titulo.variable} ${texto.variable}`}>
      <body>
        <IdiomaProvider idioma={idioma}>
          <SiteBackground />
          <div className="relative min-h-screen">{children}</div>
        </IdiomaProvider>
      </body>
    </html>
  );
}
