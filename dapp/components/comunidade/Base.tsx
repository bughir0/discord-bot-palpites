/* Peças comuns das páginas públicas da comunidade (rodada, hall da fama, agenda, membro). */
import { Topo, Rodape } from "@/components/home/Moldura";
import type { Pessoa } from "@/lib/estatisticas";
import { Entrada } from "@/components/anim/Anim";
import { idiomaAtual } from "@/lib/i18n/servidor";

export function Pagina({ children }: { children: React.ReactNode }) {
  return (
    <div className="home relative z-10 min-h-screen bg-[#05110C] font-[family-name:var(--fonte-texto)] text-[#F2EFE6]">
      <Topo />
      <main>{children}</main>
      <Rodape />
    </div>
  );
}

/** Abertura de página: título grande sobre o gramado, com texto de apoio e um espaço à direita. */
export function Abertura({
  titulo,
  sub,
  children,
  lado,
}: {
  titulo: React.ReactNode;
  sub?: React.ReactNode;
  children?: React.ReactNode;
  lado?: React.ReactNode;
}) {
  return (
    <section className="home-gramado relative overflow-hidden">
      <div aria-hidden="true" className="home-refletor refletor-acende pointer-events-none absolute inset-0" />
      <div className="relative mx-auto max-w-6xl px-5 pb-14 pt-14 sm:px-8 sm:pt-20">
        <div className="flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
          <div className="min-w-0">
            <Entrada atraso={0.15}>
              <h1 className="font-[family-name:var(--fonte-titulo)] text-5xl font-black leading-[0.95] sm:text-7xl">{titulo}</h1>
            </Entrada>
            {sub ? (
              <Entrada atraso={0.35}>
                <p className="mt-4 max-w-xl text-lg text-[#C0CAC3]">{sub}</p>
              </Entrada>
            ) : null}
          </div>
          {lado ? (
            <Entrada atraso={0.5} className="shrink-0">
              {lado}
            </Entrada>
          ) : null}
        </div>
        {children ? <Entrada atraso={0.5}>{children}</Entrada> : null}
      </div>
    </section>
  );
}

export function Secao({ id, titulo, sub, children }: { id?: string; titulo: string; sub?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section id={id} className="border-t border-white/[0.08] py-16 sm:py-20">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <h2 className="font-[family-name:var(--fonte-titulo)] text-4xl font-black leading-none sm:text-5xl">{titulo}</h2>
        {sub ? <p className="mt-3 max-w-xl text-[#C0CAC3]">{sub}</p> : null}
        <div className="mt-10">{children}</div>
      </div>
    </section>
  );
}

export function ForaDoAr({ titulo, texto }: { titulo: string; texto: string }) {
  return (
    <section className="mx-auto max-w-2xl px-5 py-32 text-center sm:px-8">
      <h1 className="font-[family-name:var(--fonte-titulo)] text-5xl font-black">{titulo}</h1>
      <p className="mt-4 text-[#C0CAC3]">{texto}</p>
      <a href="/palpites" className="mt-8 inline-block rounded-md bg-[#F7B731] px-5 py-2.5 text-sm font-semibold text-[#05110C] transition hover:bg-[#ffc94d]">
        {idiomaAtual() === "en" ? "Go to predictions" : "Ir para os palpites"}
      </a>
    </section>
  );
}

/** Avatar do Discord; sem imagem, a inicial num disco. */
export function Rosto({ p, className = "h-10 w-10 text-sm" }: { p: Pessoa; className?: string }) {
  if (p.avatar) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={p.avatar} alt="" loading="lazy" className={`${className} shrink-0 rounded-full bg-[#122C21] object-cover`} />;
  }
  return (
    <span aria-hidden="true" className={`${className} grid shrink-0 place-items-center rounded-full bg-[#122C21] font-semibold text-[#C0CAC3]`}>
      {p.nome.slice(0, 1).toUpperCase()}
    </span>
  );
}

/** Nome que vira link para o perfil quando a pessoa deixou o perfil público. */
export function NomeMembro({ p, className = "" }: { p: Pessoa; className?: string }) {
  const selo = p.selo ? <span aria-hidden="true">{p.selo} </span> : null;
  if (p.slug) {
    return (
      <a href={`/membro/${p.slug}`} className={`${className} underline decoration-white/20 underline-offset-4 transition hover:decoration-[#F7B731]`}>
        {selo}
        {p.nome}
      </a>
    );
  }
  return (
    <span className={className}>
      {selo}
      {p.nome}
    </span>
  );
}
