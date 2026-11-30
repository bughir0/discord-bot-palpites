import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Led } from "@/components/home/Led";
import { Barras } from "@/components/estatisticas/Barras";
import { Pagina, Secao, Rosto } from "@/components/comunidade/Base";
import { Compartilhar } from "@/components/comunidade/Compartilhar";
import { carregarMembro, nomeTemporada, type Membro } from "@/lib/comunidade";
import { dataCurta, numero } from "@/lib/estatisticas";

/* Perfil público de um membro (só aparece para quem ativou com /preferencias perfil-no-site). */

export const revalidate = 120;

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const m = await carregarMembro(params.slug);
  if (!m) return { title: "Perfil não encontrado · Palpito" };
  const t = m.metricas;
  const descricao = `${numero(t.saldo)} pts · ${t.exatos} placares exatos · ${t.eventos} eventos · ${m.conquistas.filter((c) => c.obtida).length} conquistas no Palpito.`;
  return {
    title: `${m.pessoa.nome} · Palpito`,
    description: descricao,
    openGraph: { title: `${m.pessoa.nome} no Palpito`, description: descricao, images: [{ url: `/membro/${m.slug}/card`, width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", title: `${m.pessoa.nome} no Palpito`, description: descricao, images: [`/membro/${m.slug}/card`] },
  };
}

const pl = (n: number, um: string, varios: string) => `${numero(n)} ${n === 1 ? um : varios}`;

export default async function MembroPage({ params }: { params: { slug: string } }) {
  const m = await carregarMembro(params.slug);
  if (!m) notFound();
  const t = m.metricas;
  const ganhas = m.conquistas.filter((c) => c.obtida);
  return (
    <Pagina>
      <section className="home-gramado relative overflow-hidden">
        <div aria-hidden="true" className="home-refletor pointer-events-none absolute inset-0" />
        <div className="relative mx-auto max-w-6xl px-5 pb-14 pt-14 sm:px-8 sm:pt-20">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
            <Rosto p={m.pessoa} className="h-24 w-24 text-4xl ring-4 ring-[#F7B731]/60 sm:h-28 sm:w-28" />
            <div className="min-w-0">
              <h1 className="break-words font-[family-name:var(--fonte-titulo)] text-5xl font-black leading-[0.95] sm:text-7xl">{m.pessoa.nome}</h1>
              <p className="mt-3 text-[#C0CAC3]">
                {t.posicao ? `${t.posicao}º no ranking de pontos` : "Ainda sem pontos nesta temporada"}
                {t.desde ? ` · na comunidade desde ${dataCurta(t.desde)}` : ""}
              </p>
            </div>
          </div>

          <div className="mt-10 grid overflow-hidden rounded-2xl bg-black/50 ring-1 ring-white/[0.1] sm:grid-cols-3">
            {[
              { v: t.saldo, r: "pontos na carteira", acende: true },
              { v: t.sequencia, r: t.sequencia ? (t.sequencia === 1 ? "dia seguido participando" : "dias seguidos participando") : `sem sequência agora · melhor: ${pl(t.melhorSequencia, "dia", "dias")}` },
              { v: ganhas.length, r: `de ${m.conquistas.length} conquistas liberadas` },
            ].map((c, i) => (
              <div key={i} className={`px-6 py-7 ${i > 0 ? "border-t border-white/[0.08] sm:border-l sm:border-t-0" : ""}`}>
                <Led texto={String(c.v)} acender={c.acende} cor={c.acende ? "#F7B731" : "#F2EFE6"} rotulo={numero(c.v)} className="h-11 w-auto max-w-full sm:h-12" />
                <p className="mt-4 text-sm text-[#C0CAC3]">{c.r}</p>
              </div>
            ))}
          </div>

          <div className="mt-8">
            <Compartilhar slug={m.slug} nome={m.pessoa.nome} />
          </div>
        </div>
      </section>

      {m.retrospectiva ? <Retrospectiva m={m} /> : null}

      <Secao titulo="Números" sub="Tudo o que essa pessoa já fez na comunidade.">
        <dl className="grid grid-cols-2 gap-x-6 gap-y-8 md:grid-cols-4">
          {[
            { n: t.palpites, r: `palpites em ${pl(t.rodadas, "rodada", "rodadas")}` },
            { n: t.pontosPalpites, r: "pontos em palpites" },
            { n: t.exatos, r: t.exatos === 1 ? "placar exato" : "placares exatos" },
            { n: t.eventos, r: `eventos · ${pl(t.mensagensEventos, "mensagem", "mensagens")}` },
            { n: t.quizzes, r: `quizzes · ${pl(t.podiosQuiz, "pódio", "pódios")}` },
            { n: t.fichasBingo, r: `fichas de bingo${t.bingosGanhos ? ` · ${t.bingosGanhos} vitória(s)` : ""}` },
            { n: t.duelosVencidos, r: `duelos vencidos de ${t.duelosJogados}` },
            { n: t.diasAtivos, r: "dias com participação" },
          ].map((i) => (
            <div key={i.r}>
              <dt className="sr-only">{i.r}</dt>
              <dd className="font-[family-name:var(--fonte-titulo)] text-3xl font-black tabular-nums sm:text-4xl">{numero(i.n)}</dd>
              <dd className="mt-1 text-sm text-[#8A9A90]">{i.r}</dd>
            </div>
          ))}
        </dl>
      </Secao>

      {m.historico.some((h) => h.jogou) ? (
        <Secao
          titulo="Pontos por rodada"
          sub={t.melhorRodada ? `Melhor rodada: a ${t.melhorRodada.numero}ª, com ${t.melhorRodada.pontos} pontos e ${pl(t.melhorRodada.exatos, "placar exato", "placares exatos")}.` : undefined}
        >
          <div className="rounded-2xl bg-[#0A1C15] p-6 ring-1 ring-white/[0.08]">
            <Barras
              rotuloA11y="Pontos de palpite por rodada"
              unidade={["ponto", "pontos"]}
              pontos={m.historico.map((h) => ({ rotulo: `${h.numero}ª`, valor: h.pontos, dica: h.jogou ? `${h.numero}ª rodada` : `${h.numero}ª rodada (não palpitou)` }))}
            />
          </div>
        </Secao>
      ) : null}

      <Secao titulo="Conquistas" sub={`${ganhas.length} de ${m.conquistas.length}. As apagadas mostram quanto falta.`}>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[...ganhas, ...m.conquistas.filter((c) => !c.obtida).sort((a, b) => b.progresso / b.alvo - a.progresso / a.alvo)].map((c) => (
            <li
              key={c.id}
              className={`flex items-start gap-4 rounded-2xl p-5 ring-1 ${c.obtida ? "bg-[#0A1C15] ring-[#F7B731]/40" : "bg-[#0A1C15]/50 ring-white/[0.06]"}`}
            >
              <span aria-hidden="true" className={`text-3xl leading-none ${c.obtida ? "" : "opacity-30 grayscale"}`}>{c.emoji}</span>
              <div className="min-w-0 flex-1">
                <p className={`font-semibold ${c.obtida ? "" : "text-[#C0CAC3]"}`}>
                  {c.nome}
                  {c.obtida ? <span className="sr-only"> (liberada)</span> : null}
                </p>
                <p className="text-sm text-[#8A9A90]">{c.descricao}</p>
                {!c.obtida ? (
                  <div className="mt-3 flex items-center gap-3">
                    <span className="h-1.5 flex-1 rounded-full bg-white/[0.06]">
                      <span className="block h-full rounded-full bg-[#F7B731]/70" style={{ width: `${Math.max(2, (c.progresso / c.alvo) * 100)}%` }} />
                    </span>
                    <span className="text-xs tabular-nums text-[#8A9A90]">
                      {numero(c.progresso)}/{numero(c.alvo)}
                    </span>
                  </div>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      </Secao>

      {t.temporadas.length ? (
        <Secao titulo="Temporadas passadas">
          <ul className="flex flex-wrap gap-3">
            {t.temporadas.map((s) => (
              <li key={s.numero} className="rounded-2xl bg-[#0A1C15] px-5 py-4 ring-1 ring-white/[0.08]">
                <p className="text-sm text-[#8A9A90]">{nomeTemporada(s.numero)}</p>
                <p className="font-[family-name:var(--fonte-titulo)] text-2xl font-black">
                  {s.posicao}º <span className="text-base font-semibold text-[#C0CAC3]">· {numero(s.pontos)} pts</span>
                </p>
              </li>
            ))}
          </ul>
        </Secao>
      ) : null}

      <section className="mx-auto max-w-6xl px-5 pb-20 sm:px-8">
        <p className="text-sm text-[#8A9A90]">
          Este perfil é público porque {m.pessoa.nome} ativou no Discord. Para tirar do ar: <code className="text-[#F2EFE6]">/preferencias perfil-no-site:False</code>.
        </p>
      </section>
    </Pagina>
  );
}

function Retrospectiva({ m }: { m: Membro }) {
  const r = m.retrospectiva!;
  const frases = [
    r.palpites ? `palpitou ${pl(r.palpites, "vez", "vezes")} e fez ${pl(r.pontosPalpites, "ponto", "pontos")}` : null,
    r.exatos ? `cravou ${pl(r.exatos, "placar exato", "placares exatos")}` : null,
    r.eventos ? `esteve em ${pl(r.eventos, "evento", "eventos")}` : null,
    r.pontosGanhos ? `somou ${pl(r.pontosGanhos, "ponto", "pontos")} na carteira${r.principalFonte ? `, a maior parte vindo de ${r.principalFonte}` : ""}` : null,
  ].filter(Boolean) as string[];
  if (!frases.length) return null;
  return (
    <Secao titulo={`Retrospectiva da ${nomeTemporada(r.temporada).toLowerCase()}`} sub={`De ${dataCurta(r.inicio)} até agora. A temporada fecha em ${dataCurta(r.fim)}.`}>
      <p className="max-w-3xl font-[family-name:var(--fonte-titulo)] text-2xl font-black leading-tight sm:text-3xl">
        Nesta temporada, {m.pessoa.nome} {frases.slice(0, -1).join(", ")}
        {frases.length > 1 ? " e " : ""}
        {frases.at(-1)}.
      </p>
      {r.melhorRodada ? (
        <p className="mt-4 text-lg text-[#C0CAC3]">
          Melhor rodada: a {r.melhorRodada.numero}ª, com {pl(r.melhorRodada.pontos, "ponto", "pontos")}.
        </p>
      ) : null}
    </Secao>
  );
}
