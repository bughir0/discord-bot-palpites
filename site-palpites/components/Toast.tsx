'use client';
import { AnimatePresence, motion } from 'motion/react';

export type ToastMsg = { id: number; texto: string; erro?: boolean };

/** Avisos curtos no alto da tela (confirmação ou erro com o que fazer). */
export function Toasts({ itens }: { itens: ToastMsg[] }) {
  return (
    <div
      className="pointer-events-none fixed inset-x-0 z-50 flex flex-col items-center gap-2 px-4"
      style={{ top: 'calc(4.25rem + env(safe-area-inset-top, 0px))' }}
      role="status"
      aria-live="polite"
    >
      <AnimatePresence>
        {itens.map((t) => (
          <motion.div
            key={t.id}
            layout
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ type: 'spring', stiffness: 460, damping: 34 }}
            className={`pointer-events-auto max-w-md rounded-md px-4 py-3 text-sm font-medium shadow-2xl ${t.erro ? 'bg-chz text-white' : 'bg-giz text-campo-950'}`}
          >
            {t.texto}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
