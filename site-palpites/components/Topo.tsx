'use client';
import { LogOut } from 'lucide-react';
import type { Usuario } from '@/lib/types';
import { AvisosCelular } from '@/components/AvisosCelular';
import { useIdioma, useT, type Idioma } from '@/lib/i18n';
import { cn } from '@/lib/utils';

const LINKS = [
  { href: '#jogos', chave: 'jogos' },
  { href: '#meus', chave: 'meus' },
  { href: '#ranking', chave: 'ranking' },
  { href: '#carteira', chave: 'carteira' },
  { href: '#conta-chz', chave: 'contaChz' },
  { href: '#regras', chave: 'regras' },
] as const;

export function Topo({ user, demo, onEntrar, onSair, avisar }: { user: Usuario | null; demo: boolean; onEntrar: () => void; onSair: () => void; avisar: (texto: string, erro?: boolean) => void }) {
  const t = useT();
  return (
    <header className="sticky z-40 border-b border-linha bg-campo-950/85 backdrop-blur-md" style={{ top: 'env(safe-area-inset-top, 0px)' }}>
      <div className="gutter mx-auto flex h-14 max-w-6xl items-center gap-8">
        <a href="#topo" className="flex items-center gap-2" aria-label={t.inicio}>
          <Bola />
          <span className="font-titulo text-[1.65rem] leading-none font-black tracking-tight">palpito</span>
        </a>
        <nav className="hidden flex-1 items-center gap-6 md:flex" aria-label={t.secoes}>
          {LINKS.map((l) => (
            <a key={l.href} href={l.href} className="text-sm text-giz-2 transition-colors hover:text-giz">
              {t.links[l.chave]}
            </a>
          ))}
        </nav>
        <div className="ml-auto flex min-w-0 items-center gap-3">
          <TrocaIdioma />
          {user ? (
            <>
              {user.avatar ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={user.avatar} alt="" className="h-8 w-8 rounded-full" />
              ) : (
                <span className="grid h-8 w-8 place-items-center rounded-full bg-campo-700 text-sm font-semibold">{user.displayName.slice(0, 1)}</span>
              )}
              <span className="hidden max-w-[18ch] truncate text-sm sm:block">{user.displayName}</span>
              {!demo && <AvisosCelular avisar={avisar} />}
              {!demo && (
                <button onClick={onSair} className="rounded-md p-2 text-giz-3 transition-colors hover:bg-white/5 hover:text-giz" aria-label={t.sair}>
                  <LogOut size={16} />
                </button>
              )}
            </>
          ) : (
            <button onClick={onEntrar} className="flex items-center gap-2 rounded-md bg-[#5865F2] px-3.5 py-2 text-sm font-semibold whitespace-nowrap text-white transition hover:bg-[#4752c4]">
              <DiscordIcon /> <span className="hidden min-[400px]:inline">{t.entrarDiscord}</span>
              <span className="min-[400px]:hidden">Discord</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

/** PT | EN: grava o mesmo cookie do site principal e troca o texto na hora. */
function TrocaIdioma() {
  const { idioma, trocarIdioma } = useIdioma();
  const t = useT();
  const opcoes: { valor: Idioma; rotulo: string; nome: string }[] = [
    { valor: 'pt', rotulo: 'PT', nome: 'Português' },
    { valor: 'en', rotulo: 'EN', nome: 'English' },
  ];
  return (
    <div role="group" aria-label={t.idioma} className="flex shrink-0 items-center rounded-full bg-campo-900 p-0.5 ring-1 ring-linha">
      {opcoes.map((o) => (
        <button
          key={o.valor}
          type="button"
          lang={o.valor === 'pt' ? 'pt-BR' : 'en'}
          aria-pressed={idioma === o.valor}
          aria-label={o.nome}
          onClick={() => trocarIdioma(o.valor)}
          className={cn(
            'rounded-full px-2 py-0.5 text-[0.7rem] font-semibold tracking-wide transition-colors',
            idioma === o.valor ? 'bg-placar text-campo-950' : 'text-giz-3 hover:text-giz',
          )}
        >
          {o.rotulo}
        </button>
      ))}
    </div>
  );
}

/** Marca: bola com o gomo central, traço simples. */
function Bola() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" className="text-placar">
      <circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M12 7.2l4.1 3-1.6 4.8h-5L7.9 10.2z" fill="currentColor" />
    </svg>
  );
}

export function DiscordIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M20.3 4.4A19.6 19.6 0 0 0 15.4 3l-.2.5a18 18 0 0 1 4.3 1.6A16.6 16.6 0 0 0 12 3.6c-2.7 0-5.2.6-7.5 1.5A18 18 0 0 1 8.8 3.5L8.6 3a19.6 19.6 0 0 0-4.9 1.4C.6 9 0 13.5.3 18a19.8 19.8 0 0 0 6 3l1.3-1.8c-.7-.3-1.4-.6-2-1l.5-.4a14 14 0 0 0 11.8 0l.5.4c-.6.4-1.3.7-2 1l1.3 1.8a19.7 19.7 0 0 0 6-3c.4-5.2-.7-9.7-3.4-13.6ZM8.5 15.3c-1.2 0-2.1-1.1-2.1-2.4s.9-2.4 2.1-2.4 2.2 1.1 2.1 2.4c0 1.3-.9 2.4-2.1 2.4Zm7 0c-1.2 0-2.1-1.1-2.1-2.4s.9-2.4 2.1-2.4 2.2 1.1 2.1 2.4c0 1.3-.9 2.4-2.1 2.4Z" />
    </svg>
  );
}
