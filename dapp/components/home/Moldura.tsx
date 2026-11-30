/* Topo e rodapé das páginas públicas (home, estatísticas, rodada, hall da fama, agenda e membros). */

/* ------------------------------------------------------------------ topo */
const LINKS = [
  { href: "/rodada", rotulo: "Rodada ao vivo" },
  { href: "/estatisticas", rotulo: "Estatísticas" },
  { href: "/hall-da-fama", rotulo: "Hall da fama" },
  { href: "/divisoes", rotulo: "Divisões" },
  { href: "/copa", rotulo: "Copa" },
  { href: "/agenda", rotulo: "Agenda" },
  { href: "/novidades", rotulo: "Novidades" },
  { href: "/documentacao", rotulo: "Documentação" },
];

export function Topo() {
  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-[#05110C]/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-8 px-5 sm:px-8">
        <a href="/" className="flex items-center gap-2.5" aria-label="Palpito, início">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/palpito-icone.svg" alt="" className="h-8 w-8 rounded-full" />
          <span className="font-[family-name:var(--fonte-titulo)] text-2xl font-black tracking-tight">palpito</span>
        </a>
        <nav className="hidden flex-1 items-center gap-5 whitespace-nowrap text-sm text-[#C0CAC3] xl:flex" aria-label="Páginas">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href} className="transition-colors hover:text-[#F2EFE6]">{l.rotulo}</a>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-3">
          <a href="/quiz" className="hidden whitespace-nowrap text-sm text-[#8A9A90] transition-colors hover:text-[#F2EFE6] sm:block">
            Área da equipe
          </a>
          <a href="/palpites" className="rounded-md bg-[#F7B731] px-4 py-2 text-sm font-semibold text-[#05110C] transition hover:bg-[#ffc94d]">
            Palpitar
          </a>
        </div>
      </div>
      {/* No celular, as páginas ficam numa faixa que rola de lado. */}
      <nav className="flex gap-5 overflow-x-auto border-t border-white/[0.06] px-5 py-2.5 text-sm text-[#C0CAC3] [scrollbar-width:none] xl:hidden" aria-label="Páginas">
        {LINKS.map((l) => (
          <a key={l.href} href={l.href} className="shrink-0 transition-colors hover:text-[#F2EFE6]">{l.rotulo}</a>
        ))}
      </nav>
    </header>
  );
}

export function Rodape() {
  return (
    <footer className="border-t border-white/[0.08]">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-8 text-sm text-[#8A9A90] sm:px-8">
        <span>Palpito, o bolão do Brasileirão da comunidade no Discord.</span>
        <nav aria-label="Rodapé" className="flex gap-5">
          <a href="/novidades" className="hover:text-[#F2EFE6]">Novidades</a>
          <a href="/documentacao" className="hover:text-[#F2EFE6]">Documentação</a>
        </nav>
        <a href="https://www.sapiensinteticos.com/" target="_blank" rel="noopener noreferrer" className="hover:text-[#F2EFE6]">
          sapiensinteticos.com
        </a>
      </div>
    </footer>
  );
}
