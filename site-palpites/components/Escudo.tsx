'use client';
import { useState } from 'react';
import { cn } from '@/lib/utils';
import { corTime, sigla } from '@/lib/format';

/** Escudo do time; sem imagem, mostra a sigla num disco com cor estável do clube. */
export function Escudo({ nome, url, tamanho = 'md' }: { nome: string; url?: string | null; tamanho?: 'sm' | 'md' | 'lg' | 'xl' }) {
  const [erro, setErro] = useState(false);
  const caixa = tamanho === 'xl' ? 'h-14 w-14 sm:h-24 sm:w-24' : tamanho === 'lg' ? 'h-14 w-14 sm:h-16 sm:w-16' : tamanho === 'sm' ? 'h-7 w-7' : 'h-9 w-9';
  if (url && !erro) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt="" loading="lazy" onError={() => setErro(true)} className={cn(caixa, 'shrink-0 object-contain')} />;
  }
  return (
    <span
      aria-hidden="true"
      className={cn(caixa, 'grid shrink-0 place-items-center rounded-full font-titulo font-extrabold text-white/90', tamanho === 'xl' ? 'text-lg sm:text-2xl' : tamanho === 'lg' ? 'text-lg' : 'text-[0.7rem]')}
      style={{ background: corTime(nome) }}
    >
      {sigla(nome)}
    </span>
  );
}
