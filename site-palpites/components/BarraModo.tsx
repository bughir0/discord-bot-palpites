'use client';
import { motion } from 'motion/react';
import type { Estado, Modo } from '@/lib/types';
import { infoModo, ORDEM_MODOS } from '@/lib/modos';
import { useIdioma, useT } from '@/lib/i18n';

/** Escolha do modo: vale para o placar do topo e para todos os jogos. */
export function BarraModo({ modo, onModo, estado }: { modo: Modo; onModo: (m: Modo) => void; estado: Estado | null }) {
  const t = useT();
  const { idioma } = useIdioma();
  const regra = (m: Modo) => {
    if (!estado) return '';
    if (m === 'chz') return estado.chz.enabled ? t.regraChz(estado.chz.multExato) : t.desativado;
    if (m === 'pimentinhas') return t.regraPimentinhas(estado.regras.multExato);
    return t.regraGratis(estado.regras.pontosExato);
  };
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div role="radiogroup" aria-label={t.comoPalpitar} className="inline-flex w-full rounded-lg bg-campo-900 p-1 ring-1 ring-linha sm:w-auto">
        {ORDEM_MODOS.map((m) => {
          const ativo = m === modo;
          const info = infoModo(m, idioma);
          return (
            <button
              key={m}
              role="radio"
              aria-checked={ativo}
              onClick={() => onModo(m)}
              className="relative isolate flex-1 rounded-md px-4 py-2 text-sm font-semibold transition-colors sm:flex-none"
              style={{ color: ativo ? info.tinta : undefined }}
            >
              {ativo && (
                <motion.span layoutId="modo" className="absolute inset-0 -z-10 rounded-md" style={{ background: info.cor }} transition={{ type: 'spring', stiffness: 500, damping: 38 }} />
              )}
              <span className={ativo ? '' : 'text-giz-2'}>{info.curto}</span>
            </button>
          );
        })}
      </div>
      <p className="text-sm text-giz-2">
        <span className="text-giz">{infoModo(modo, idioma).nome}</span>
        {estado && <span className="text-giz-3">, {regra(modo)}</span>}
      </p>
    </div>
  );
}
