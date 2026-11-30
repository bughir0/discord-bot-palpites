import type { Metadata } from "next";
import { Pagina, Abertura, Secao, ForaDoAr, Rosto, NomeMembro } from "@/components/comunidade/Base";
import { carregarHall } from "@/lib/comunidade";
import { Lista, Item, Subir } from "@/components/anim/Anim";
import { formatos, type Idioma } from "@/lib/i18n/idioma";
import { idiomaAtual } from "@/lib/i18n/servidor";
import { doBot } from "@/lib/i18n/bot";

/* Hall da fama: pódio de cada temporada encerrada e os recordes da comunidade. */

export const dynamic = "force-dynamic";

const TEXTOS = {
  pt: {
    metaTitulo: "Hall da fama · Palpito",
    metaDescricao: "Campeões de cada temporada e os recordes da comunidade do Palpito.",
    foraTitulo: "Hall da fama fora do ar",
    foraTexto: "O bot não respondeu agora. Tente de novo em alguns minutos.",
    titulo: "Hall da fama",
    sub: "Quem terminou cada temporada no pódio e os recordes que ainda ninguém bateu.",
    recordes: "Recordes",
    recordesSub: "As marcas mais altas desde que o Palpito começou a contar.",
    semRecordes: "Ainda não há recordes.",
    campeoes: "Campeões por temporada",
    campeoesSub: "Os três primeiros em pontos quando cada temporada fechou.",
    encerrada: (data: string) => `encerrada em ${data}`,
    podio: (temporada: string) => `Pódio da ${temporada}`,
    lugar: (pos: string) => `${pos} lugar`,
    semTemporadas: "Nenhuma temporada terminou ainda. O primeiro pódio aparece aqui quando a atual fechar.",
  },
  en: {
    metaTitulo: "Hall of fame · Palpito",
    metaDescricao: "Each season's champions and the Palpito community's records.",
    foraTitulo: "Hall of fame unavailable",
    foraTexto: "The bot didn't respond just now. Try again in a few minutes.",
    titulo: "Hall of fame",
    sub: "Who finished each season on the podium, and the records nobody has beaten yet.",
    recordes: "Records",
    recordesSub: "The highest marks since Palpito started keeping count.",
    semRecordes: "No records yet.",
    campeoes: "Champions by season",
    campeoesSub: "The top three in points when each season ended.",
    encerrada: (data: string) => `ended ${data}`,
    podio: (temporada: string) => `${temporada} podium`,
    lugar: (pos: string) => `${pos} place`,
    semTemporadas: "No season has ended yet. The first podium shows up here when the current one wraps up.",
  },
};

export async function generateMetadata(): Promise<Metadata> {
  const t = TEXTOS[idiomaAtual()];
  return { title: t.metaTitulo, description: t.metaDescricao };
}

const ORDEM = [1, 0, 2];
const ALTURA = ["h-24", "h-16", "h-12"];

export default async function HallPage() {
  const idioma: Idioma = idiomaAtual();
  const t = TEXTOS[idioma];
  const f = formatos(idioma);
  const d = await carregarHall();
  if (!d) {
    return (
      <Pagina>
        <ForaDoAr titulo={t.foraTitulo} texto={t.foraTexto} />
      </Pagina>
    );
  }
  return (
    <Pagina>
      <Abertura titulo={t.titulo} sub={t.sub} />

      <Secao titulo={t.recordes} sub={t.recordesSub}>
        {d.recordes.length ? (
          <Lista className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {d.recordes.map((r) => (
              <Item subindo key={r.titulo} className="cartao-vivo flex flex-col rounded-2xl bg-[#0A1C15] p-6 ring-1 ring-white/[0.08]">
                <h3 className="text-sm text-[#8A9A90]">{doBot(r.titulo, idioma)}</h3>
                <p className="mt-2 font-[family-name:var(--fonte-titulo)] text-4xl font-black text-[#F7B731]">{doBot(r.valor, idioma)}</p>
                <div className="mt-auto flex items-center gap-3 pt-6">
                  <Rosto p={r} />
                  <div className="min-w-0">
                    <NomeMembro p={r} className="block truncate font-semibold" />
                    <span className="block truncate text-xs text-[#8A9A90]">{doBot(r.detalhe, idioma)}</span>
                  </div>
                </div>
              </Item>
            ))}
          </Lista>
        ) : (
          <p className="text-[#C0CAC3]">{t.semRecordes}</p>
        )}
      </Secao>

      <Secao titulo={t.campeoes} sub={t.campeoesSub}>
        {d.temporadas.length ? (
          <div className="grid gap-6 md:grid-cols-2">
            {d.temporadas.map((tp) => (
              <article key={tp.numero} className="rounded-2xl bg-[#0A1C15] p-6 ring-1 ring-white/[0.08]">
                <header className="flex items-baseline justify-between gap-4">
                  <h3 className="font-[family-name:var(--fonte-titulo)] text-2xl font-black">{f.temporada(tp.numero)}</h3>
                  <span className="text-sm text-[#8A9A90]">{t.encerrada(f.dataCurta(tp.fim))}</span>
                </header>
                <ol className="mt-8 grid grid-cols-3 items-end gap-3" aria-label={t.podio(f.temporada(tp.numero))}>
                  {ORDEM.map((i) => {
                    const p = tp.top[i];
                    if (!p) return <li key={i} aria-hidden="true" />;
                    return (
                      <li key={i} className="flex min-w-0 flex-col items-center text-center">
                        <Rosto p={p} className={i === 0 ? "h-16 w-16 text-xl" : "h-12 w-12 text-base"} />
                        <NomeMembro p={p} className="mt-2 w-full truncate text-sm font-semibold" />
                        <span className="text-xs text-[#C0CAC3]">{f.numero(p.pontos)} pts</span>
                        <Subir
                          atraso={i === 0 ? 0.35 : i === 1 ? 0.15 : 0.25}
                          className={`mt-3 flex w-full items-start justify-center rounded-t-lg pt-2 font-[family-name:var(--fonte-titulo)] text-2xl font-black ${ALTURA[i]} ${
                            i === 0 ? "bg-[#F7B731] text-[#05110C]" : "bg-[#122C21] text-[#C0CAC3]"
                          }`}
                        >
                          <span className="sr-only">{t.lugar(f.posicao(i + 1))}</span>
                          <span aria-hidden="true">{i + 1}</span>
                        </Subir>
                      </li>
                    );
                  })}
                </ol>
              </article>
            ))}
          </div>
        ) : (
          <p className="text-[#C0CAC3]">{t.semTemporadas}</p>
        )}
      </Secao>
    </Pagina>
  );
}
