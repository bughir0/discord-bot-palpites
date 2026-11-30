/* Topo e rodapé das páginas públicas (home e estatísticas). */

/* ------------------------------------------------------------------ topo */
export function Topo() {
  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-[#05110C]/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-8 px-5 sm:px-8">
        <a href="/" className="flex items-center gap-2.5" aria-label="Palpito, início">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/palpito-icone.svg" alt="" className="h-8 w-8 rounded-full" />
          <span className="font-[family-name:var(--fonte-titulo)] text-2xl font-black tracking-tight">palpito</span>
        </a>
        <nav className="hidden flex-1 items-center gap-7 text-sm text-[#C0CAC3] md:flex" aria-label="Seções">
          <a href="/#modos" className="transition-colors hover:text-[#F2EFE6]">Modos</a>
          <a href="/#como-funciona" className="transition-colors hover:text-[#F2EFE6]">Como funciona</a>
          <a href="/#rodada" className="transition-colors hover:text-[#F2EFE6]">Rodada</a>
          <a href="/#discord" className="transition-colors hover:text-[#F2EFE6]">No Discord</a>
          <a href="/estatisticas" className="transition-colors hover:text-[#F2EFE6]">Estatísticas</a>
        </nav>
        <div className="ml-auto flex items-center gap-3">
          <a href="/quiz" className="hidden text-sm text-[#8A9A90] transition-colors hover:text-[#F2EFE6] sm:block">
            Área da equipe
          </a>
          <a href="/palpites" className="rounded-md bg-[#F7B731] px-4 py-2 text-sm font-semibold text-[#05110C] transition hover:bg-[#ffc94d]">
            Palpitar
          </a>
        </div>
      </div>
    </header>
  );
}

export function Rodape() {
  return (
    <footer className="border-t border-white/[0.08]">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-8 text-sm text-[#8A9A90] sm:px-8">
        <span>Palpito, o bolão do Brasileirão da comunidade no Discord.</span>
        <a href="https://www.sapiensinteticos.com/" target="_blank" rel="noopener noreferrer" className="hover:text-[#F2EFE6]">
          sapiensinteticos.com
        </a>
      </div>
    </footer>
  );
}
