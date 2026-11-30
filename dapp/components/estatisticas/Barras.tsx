"use client";

import { useState } from "react";
import { useIdioma } from "@/components/i18n/IdiomaProvider";
import { formatos } from "@/lib/i18n/idioma";

/**
 * Barras verticais de uma série só (magnitude), em âmbar. Passar o mouse ou focar
 * numa coluna mostra o valor; a coluna inteira é a área de toque, não só a barra.
 */
export function Barras({
  pontos,
  unidade,
  altura = 180,
  rotuloA11y,
  destacarUltimo = false,
}: {
  pontos: { rotulo: string; valor: number; dica?: string }[];
  /** [singular, plural], ex.: ["palpite", "palpites"] */
  unidade: [string, string];
  altura?: number;
  rotuloA11y: string;
  destacarUltimo?: boolean;
}) {
  const [foco, setFoco] = useState<number | null>(null);
  const { numero } = formatos(useIdioma());
  const fmt = (n: number) => `${numero(n)} ${n === 1 ? unidade[0] : unidade[1]}`;
  const max = Math.max(1, ...pontos.map((p) => p.valor));
  const mostrarTodos = pontos.length <= 8;
  const passo = Math.ceil(pontos.length / 6);

  return (
    <figure className="w-full">
      <div className="relative" style={{ height: altura }} role="group" aria-label={rotuloA11y} onMouseLeave={() => setFoco(null)}>
        {/* guias recessivas */}
        {[0.5, 1].map((f) => (
          <div key={f} aria-hidden="true" className="absolute inset-x-0 border-t border-dashed border-white/[0.07]" style={{ bottom: `${f * 100}%` }} />
        ))}
        <div className="absolute inset-0 flex items-end gap-[2px]">
          {pontos.map((p, i) => {
            const h = p.valor === 0 ? 0 : Math.max(3, (p.valor / max) * 100);
            const ativo = foco === i;
            const ultimo = destacarUltimo && i === pontos.length - 1;
            return (
              <button
                key={p.rotulo + i}
                type="button"
                tabIndex={0}
                aria-label={`${p.dica ?? p.rotulo}: ${fmt(p.valor)}`}
                onMouseEnter={() => setFoco(i)}
                onFocus={() => setFoco(i)}
                onBlur={() => setFoco(null)}
                className="relative flex h-full flex-1 items-end justify-center rounded-t-[4px] outline-none focus-visible:bg-white/[0.04]"
              >
                <span
                  className="block w-full max-w-[44px] rounded-t-[4px] transition-[background-color,height] duration-300"
                  style={{
                    height: `${h}%`,
                    backgroundColor: ativo || ultimo ? "#F7B731" : "rgba(247,183,49,0.55)",
                  }}
                />
                {ativo ? (
                  <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 -translate-x-1/2 whitespace-nowrap rounded-md bg-[#F2EFE6] px-2.5 py-1.5 text-xs font-semibold text-[#05110C] shadow-lg">
                    {p.dica ?? p.rotulo}: {fmt(p.valor)}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>
      <div aria-hidden="true" className="mt-2 flex gap-[2px] text-[11px] text-[#8A9A90]">
        {pontos.map((p, i) => (
          <span key={i} className="flex flex-1 justify-center overflow-visible whitespace-nowrap">
            {mostrarTodos || i % passo === 0 ? p.rotulo : ""}
          </span>
        ))}
      </div>
    </figure>
  );
}

/** Barras horizontais com o nome escrito: para o ranking de comandos. */
export function BarrasDeitadas({ itens }: { itens: { nome: string; valor: number }[] }) {
  const unidade = formatos(useIdioma()).numero;
  const max = Math.max(1, ...itens.map((i) => i.valor));
  return (
    <ul className="space-y-2.5">
      {itens.map((it) => (
        <li key={it.nome} className="grid grid-cols-[minmax(0,9rem)_1fr_auto] items-center gap-3 text-sm" title={`/${it.nome}: ${unidade(it.valor)}`}>
          <code className="truncate font-sans text-[#F2EFE6]">/{it.nome}</code>
          <span className="h-2.5 rounded-full bg-white/[0.05]">
            <span className="block h-full rounded-full bg-[#F7B731]" style={{ width: `${Math.max(2, (it.valor / max) * 100)}%` }} />
          </span>
          <span className="w-14 text-right tabular-nums text-[#C0CAC3]">{unidade(it.valor)}</span>
        </li>
      ))}
    </ul>
  );
}
