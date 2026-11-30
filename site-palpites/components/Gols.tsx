'use client';
import { AnimatePresence, motion } from 'motion/react';
import { Minus, Plus } from 'lucide-react';
import { useRef } from 'react';
import { cn } from '@/lib/utils';
import { useT } from '@/lib/i18n';

/**
 * Número de gols com aparência de placar de LED.
 * Toque no + / − (rápido no celular) ou digite direto no número.
 */
export function Gols({
  valor,
  onChange,
  disabled,
  time,
  grande = false,
  aceso = false,
}: {
  valor: number | null;
  onChange: (v: number | null) => void;
  disabled?: boolean;
  time: string;
  grande?: boolean;
  aceso?: boolean;
}) {
  const t = useT();
  // Ref com o valor mais recente: toques rápidos seguidos somam certo antes do próximo render.
  const atual = useRef(valor);
  atual.current = valor;
  const mudar = (d: number) => {
    const novo = Math.max(0, Math.min(20, (atual.current ?? 0) + d));
    atual.current = novo;
    onChange(novo);
  };
  const botao = cn(
    'grid place-items-center rounded-md text-giz-3 transition-colors hover:bg-white/5 hover:text-giz disabled:pointer-events-none disabled:opacity-25',
    grande ? 'h-7 w-12 sm:h-8 sm:w-14' : 'h-6 w-9',
  );
  return (
    <div className="flex flex-col items-center">
      <button type="button" disabled={disabled} onClick={() => mudar(1)} aria-label={t.maisGol(time)} className={botao}>
        <Plus size={grande ? 18 : 14} />
      </button>
      <label
        className={cn(
          'relative grid place-items-center overflow-hidden rounded-md bg-black/50 ring-1 ring-inset ring-white/10',
          grande ? 'h-20 w-16 sm:h-24 sm:w-20' : 'h-10 w-10',
          aceso && 'ring-placar/70',
        )}
      >
        <span className="sr-only">{t.golsDe(time)}</span>
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={valor ?? 'vazio'}
            initial={{ y: '-60%', opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '60%', opacity: 0 }}
            transition={{ type: 'spring', stiffness: 520, damping: 34 }}
            className={cn(
              'led pointer-events-none absolute leading-none font-black tabular',
              grande ? 'text-[3.4rem] sm:text-[4.4rem]' : 'text-[1.6rem]',
              valor === null && 'opacity-25',
            )}
          >
            {valor ?? '0'}
          </motion.span>
        </AnimatePresence>
        <input
          type="number"
          inputMode="numeric"
          min={0}
          max={20}
          disabled={disabled}
          value={valor ?? ''}
          onChange={(e) => {
            const t = e.target.value.replace(/\D/g, '').slice(0, 2);
            onChange(t === '' ? null : Math.min(20, Number(t)));
          }}
          className="absolute inset-0 bg-transparent text-center text-transparent caret-placar outline-none disabled:cursor-not-allowed"
        />
      </label>
      <button type="button" disabled={disabled} onClick={() => mudar(-1)} aria-label={t.menosGol(time)} className={botao}>
        <Minus size={grande ? 18 : 14} />
      </button>
    </div>
  );
}
