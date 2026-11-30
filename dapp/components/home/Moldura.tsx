/* Topo e rodapé das páginas públicas (home, estatísticas, rodada, hall da fama, agenda e membros). */
import { SeletorIdioma } from "@/components/i18n/SeletorIdioma";
import { idiomaAtual } from "@/lib/i18n/servidor";
import { SERVIDOR_OFICIAL } from "@/lib/links";

const TEXTOS = {
  pt: {
    links: [
      { href: "/rodada", rotulo: "Rodada ao vivo" },
      { href: "/estatisticas", rotulo: "Estatísticas" },
      { href: "/hall-da-fama", rotulo: "Hall da fama" },
      { href: "/divisoes", rotulo: "Divisões" },
      { href: "/copa", rotulo: "Copa" },
      { href: "/agenda", rotulo: "Agenda" },
      { href: "/novidades", rotulo: "Novidades" },
      { href: "/documentacao", rotulo: "Documentação" },
    ],
    inicio: "Palpito, início",
    paginas: "Páginas",
    equipe: "Área da equipe",
    palpitar: "Palpitar",
    rodape: "Palpito, o bolão do Brasileirão da comunidade no Discord.",
    rodapeNav: "Rodapé",
    servidorOficial: "Servidor oficial",
  },
  en: {
    links: [
      { href: "/rodada", rotulo: "Live round" },
      { href: "/estatisticas", rotulo: "Stats" },
      { href: "/hall-da-fama", rotulo: "Hall of fame" },
      { href: "/divisoes", rotulo: "Divisions" },
      { href: "/copa", rotulo: "Cup" },
      { href: "/agenda", rotulo: "Schedule" },
      { href: "/novidades", rotulo: "What's new" },
      { href: "/documentacao", rotulo: "Docs" },
    ],
    inicio: "Palpito, home",
    paginas: "Pages",
    equipe: "Staff area",
    palpitar: "Predict",
    rodape: "Palpito, the community's Brasileirão prediction pool on Discord.",
    rodapeNav: "Footer",
    servidorOficial: "Official server",
  },
};

/* ------------------------------------------------------------------ topo */
export function Topo() {
  const t = TEXTOS[idiomaAtual()];
  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-[#05110C]/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-8 px-5 sm:px-8">
        <a href="/" className="flex items-center gap-2.5" aria-label={t.inicio}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/palpito-icone.svg" alt="" className="h-8 w-8 rounded-full" />
          <span className="font-[family-name:var(--fonte-titulo)] text-2xl font-black tracking-tight">palpito</span>
        </a>
        <nav className="hidden flex-1 items-center gap-5 whitespace-nowrap text-sm text-[#C0CAC3] xl:flex" aria-label={t.paginas}>
          {t.links.map((l) => (
            <a key={l.href} href={l.href} className="transition-colors hover:text-[#F2EFE6]">{l.rotulo}</a>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-3">
          <SeletorIdioma />
          <a href="/quiz" className="hidden whitespace-nowrap text-sm text-[#8A9A90] transition-colors hover:text-[#F2EFE6] sm:block">
            {t.equipe}
          </a>
          <a href="/palpites" className="rounded-md bg-[#F7B731] px-4 py-2 text-sm font-semibold text-[#05110C] transition hover:bg-[#ffc94d]">
            {t.palpitar}
          </a>
        </div>
      </div>
      {/* No celular, as páginas ficam numa faixa que rola de lado. */}
      <nav className="flex gap-5 overflow-x-auto border-t border-white/[0.06] px-5 py-2.5 text-sm text-[#C0CAC3] [scrollbar-width:none] xl:hidden" aria-label={t.paginas}>
        {t.links.map((l) => (
          <a key={l.href} href={l.href} className="shrink-0 transition-colors hover:text-[#F2EFE6]">{l.rotulo}</a>
        ))}
      </nav>
    </header>
  );
}

export function Rodape() {
  const t = TEXTOS[idiomaAtual()];
  return (
    <footer className="border-t border-white/[0.08]">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-8 text-sm text-[#8A9A90] sm:px-8">
        <span>{t.rodape}</span>
        <nav aria-label={t.rodapeNav} className="flex gap-5">
          <a href="/novidades" className="hover:text-[#F2EFE6]">{t.links[6].rotulo}</a>
          <a href="/documentacao" className="hover:text-[#F2EFE6]">{t.links[7].rotulo}</a>
          <a href={SERVIDOR_OFICIAL} target="_blank" rel="noopener noreferrer" className="hover:text-[#F2EFE6]">{t.servidorOficial}</a>
        </nav>
        <a href="https://www.sapiensinteticos.com/" target="_blank" rel="noopener noreferrer" className="hover:text-[#F2EFE6]">
          sapiensinteticos.com
        </a>
      </div>
    </footer>
  );
}
