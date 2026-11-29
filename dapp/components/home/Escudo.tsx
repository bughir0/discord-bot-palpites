"use client";
import { useState } from "react";

function sigla(nome: string) {
  const limpo = nome.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z ]/g, "").trim();
  const p = limpo.split(/\s+/);
  return (p.length > 1 ? p[0].slice(0, 2) + p[1][0] : limpo.slice(0, 3)).toUpperCase();
}

/** Escudo do time; sem imagem, a sigla num disco. */
export function Escudo({ nome, url, className = "h-8 w-8" }: { nome: string; url: string | null; className?: string }) {
  const [erro, setErro] = useState(false);
  if (url && !erro) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt="" loading="lazy" onError={() => setErro(true)} className={`${className} shrink-0 object-contain`} />;
  }
  return (
    <span aria-hidden="true" className={`${className} grid shrink-0 place-items-center rounded-full bg-[#1B3B2D] text-[0.6rem] font-bold text-[#F2EFE6]`}>
      {sigla(nome)}
    </span>
  );
}
