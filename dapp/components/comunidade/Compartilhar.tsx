"use client";
import { useState } from "react";
import { useIdioma } from "@/components/i18n/IdiomaProvider";

const TEXTOS = {
  pt: {
    titulo: (nome: string) => `${nome} no Palpito`,
    baixar: "Baixar imagem",
    copiado: "Link copiado",
    compartilhar: "Compartilhar link",
  },
  en: {
    titulo: (nome: string) => `${nome} on Palpito`,
    baixar: "Download image",
    copiado: "Link copied",
    compartilhar: "Share link",
  },
};

/** Copiar o link do perfil e baixar a imagem para postar. */
export function Compartilhar({ slug, nome }: { slug: string; nome: string }) {
  const idioma = useIdioma();
  const t = TEXTOS[idioma];
  const [copiado, setCopiado] = useState(false);
  async function copiar() {
    const url = `${window.location.origin}/membro/${slug}`;
    try {
      if (navigator.share && window.matchMedia("(pointer: coarse)").matches) {
        await navigator.share({ title: t.titulo(nome), url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      /* usuário cancelou */
    }
  }
  return (
    <div className="flex flex-wrap gap-3">
      <a
        href={`/membro/${slug}/card${idioma === "en" ? "?lang=en" : ""}`}
        download={`palpito-${slug}.png`}
        className="rounded-md bg-[#F7B731] px-4 py-2 text-sm font-semibold text-[#05110C] transition hover:bg-[#ffc94d]"
      >
        {t.baixar}
      </a>
      <button
        type="button"
        onClick={() => void copiar()}
        className="rounded-md px-4 py-2 text-sm font-semibold text-[#F2EFE6] ring-1 ring-white/20 transition hover:ring-white/40"
        aria-live="polite"
      >
        {copiado ? t.copiado : t.compartilhar}
      </button>
    </div>
  );
}
