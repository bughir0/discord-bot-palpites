"use client";
import { useState } from "react";

/** Copiar o link do perfil e baixar a imagem para postar. */
export function Compartilhar({ slug, nome }: { slug: string; nome: string }) {
  const [copiado, setCopiado] = useState(false);
  async function copiar() {
    const url = `${window.location.origin}/membro/${slug}`;
    try {
      if (navigator.share && window.matchMedia("(pointer: coarse)").matches) {
        await navigator.share({ title: `${nome} no Palpito`, url });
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
        href={`/membro/${slug}/card`}
        download={`palpito-${slug}.png`}
        className="rounded-md bg-[#F7B731] px-4 py-2 text-sm font-semibold text-[#05110C] transition hover:bg-[#ffc94d]"
      >
        Baixar imagem
      </a>
      <button
        type="button"
        onClick={() => void copiar()}
        className="rounded-md px-4 py-2 text-sm font-semibold text-[#F2EFE6] ring-1 ring-white/20 transition hover:ring-white/40"
        aria-live="polite"
      >
        {copiado ? "Link copiado" : "Compartilhar link"}
      </button>
    </div>
  );
}
