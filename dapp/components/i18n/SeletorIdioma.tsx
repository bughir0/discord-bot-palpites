"use client";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { COOKIE_IDIOMA, type Idioma } from "@/lib/i18n/idioma";
import { useIdioma } from "@/components/i18n/IdiomaProvider";

const OPCOES: { id: Idioma; curto: string; nome: string }[] = [
  { id: "pt", curto: "PT", nome: "Português (Brasil)" },
  { id: "en", curto: "EN", nome: "English" },
];

/** Troca PT/EN: guarda no cookie por um ano e recarrega os dados da página no idioma novo. */
export function SeletorIdioma({ className = "" }: { className?: string }) {
  const atual = useIdioma();
  const router = useRouter();
  const [trocando, iniciar] = useTransition();
  const escolher = (id: Idioma) => {
    if (id === atual) return;
    document.cookie = `${COOKIE_IDIOMA}=${id}; path=/; max-age=31536000; samesite=lax`;
    document.documentElement.lang = id === "en" ? "en" : "pt-BR";
    iniciar(() => router.refresh());
  };
  return (
    <div
      role="group"
      aria-label={atual === "en" ? "Language" : "Idioma"}
      className={`inline-flex shrink-0 items-center rounded-md p-0.5 ring-1 ring-white/[0.12] ${trocando ? "opacity-60" : ""} ${className}`}
    >
      {OPCOES.map((o) => (
        <button
          key={o.id}
          type="button"
          lang={o.id === "en" ? "en" : "pt-BR"}
          title={o.nome}
          aria-label={o.nome}
          aria-pressed={atual === o.id}
          onClick={() => escolher(o.id)}
          className={`rounded px-2 py-1 text-xs font-semibold transition-colors ${
            atual === o.id ? "bg-[#F7B731] text-[#05110C]" : "text-[#C0CAC3] hover:text-[#F2EFE6]"
          }`}
        >
          {o.curto}
        </button>
      ))}
    </div>
  );
}
