import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Led } from "@/components/home/Led";
import { Barras } from "@/components/estatisticas/Barras";
import { Pagina, Secao, Rosto } from "@/components/comunidade/Base";
import { Compartilhar } from "@/components/comunidade/Compartilhar";
import { carregarMembro, nomeTemporada, type Membro } from "@/lib/comunidade";
import { dataCurta, numero } from "@/lib/estatisticas";
import { Lista, Item, Contador, Barra } from "@/components/anim/Anim";

/* Perfil público de um membro (só aparece para quem ativou com /preferencias perfil-no-site). */

export const dynamic = "force-dynamic";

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
  const v = m.visuais;
  return (
    <Pagina>
      <section className="home-gramado relative overflow-hidden">
        <div aria-hidden="true" className="home-refletor pointer-events-none absolute inset-0" />
        <div className="relative mx-auto max-w-6xl px-5 pb-14 pt-14 sm:px-8 sm:pt-20">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
            <span className="inline-flex shrink-0 self-start rounded-full p-[7px] sm:self-center" style={{ background: v?.moldura?.cor ?? "rgba(247,183,49,0.6)" }}>
              <Rosto p={m.pessoa} className="h-24 w-24 text-4xl ring-[3px] ring-[#05110C] sm:h-28 sm:w-28" />
            </span>
            <div className="min-w-0">
              {v?.titulo || v?.rei ? (
                <p className="mb-2 font-semibold text-[#F7B731]">
                  {v.rei ? <span aria-hidden="true">👑 </span> : null}
                  {v.titulo ?? "Rei da rodada"}
                </p>
              ) : null}
              <h1 className="break-words font-[family-name:var(--fonte-titulo)] text-5xl font-black leading-[0.95] sm:text-7xl">
                {v?.selo ? <span aria-hidden="true">{v.selo} </span> : null}
                {m.pessoa.nome}
              </h1>
              <p className="mt-3 text-[#C0CAC3]">
                {t.posicao ? `${t.posicao}º no ranking de pontos` : "Ainda sem pontos nesta temporada"}
                {m.divisao ? ` · ${m.divisao.nome}${m.divisao.posicao ? ` (${m.divisao.posicao}º no mês)` : ""}` : ""}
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

          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Compartilhar slug={m.slug} nome={m.pessoa.nome} />
            <a href={`/comparar?a=${m.slug}`} className="text-sm font-semibold text-[#C0CAC3] underline decoration-white/20 underline-offset-4 transition hover:text-[#F2EFE6] hover:decoration-[#F7B731]">
              Comparar com outro perfil
            </a>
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
            ...(m.album?.tenho ? [{ n: m.album.tenho, r: `de ${m.album.total} figurinhas no álbum` }] : []),
            ...(v?.vezesRei ? [{ n: v.vezesRei, r: v.vezesRei === 1 ? "vez rei da rodada" : "vezes rei da rodada" }] : []),
          ].map((i) => (
            <div key={i.r}>
              <dt className="sr-only">{i.r}</dt>
              <dd className="font-[family-name:var(--fonte-titulo)] text-3xl font-black tabular-nums sm:text-4xl">
                <Contador valor={i.n} />
              </dd>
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

      {m.numerosPorTime?.times.length ? <PorTime n={m.numerosPorTime} /> : null}

      <Secao titulo="Conquistas" sub={`${ganhas.length} de ${m.conquistas.length}. As apagadas mostram quanto falta.`}>
        <Lista className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[...ganhas, ...m.conquistas.filter((c) => !c.obtida).sort((a, b) => b.progresso / b.alvo - a.progresso / a.alvo)].map((c) => (
            <Item
              subindo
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
                      <Barra pct={(c.progresso / c.alvo) * 100} className="block h-full rounded-full bg-[#F7B731]/70" />
                    </span>
                    <span className="text-xs tabular-nums text-[#8A9A90]">
                      {numero(c.progresso)}/{numero(c.alvo)}
                    </span>
                  </div>
                ) : null}
              </div>
            </Item>
          ))}
        </Lista>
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
  const x = m.retrospectivaCompleta;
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
      {x && !x.vazio ? (
        <dl className="mt-10 grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
          {[
            x.aproveitamento != null ? { t: `${x.aproveitamento}%`, r: "dos resultados acertados" } : null,
            x.mediaPorPalpite != null ? { t: String(x.mediaPorPalpite).replace(".", ","), r: `pontos por palpite (comunidade: ${String(x.mediaComunidade ?? 0).replace(".", ",")})` } : null,
            x.placarFavorito ? { t: x.placarFavorito.placar, r: `placar favorito, palpitado ${pl(x.placarFavorito.vezes, "vez", "vezes")}` } : null,
            x.timeMaisPalpitado ? { t: x.timeMaisPalpitado.time, r: "time que mais apareceu nos palpites" } : null,
            x.zebra ? { t: `${x.zebra.pct}%`, r: `acertaram o resultado de ${x.zebra.jogo}, cravado por ${m.pessoa.nome}` } : null,
            x.vezesRei ? { t: String(x.vezesRei), r: x.vezesRei === 1 ? "vez rei da rodada" : "vezes rei da rodada" } : null,
          ]
            .filter((i): i is { t: string; r: string } => !!i)
            .map((i) => (
              <div key={i.r}>
                <dt className="sr-only">{i.r}</dt>
                <dd className="truncate font-[family-name:var(--fonte-titulo)] text-3xl font-black">{i.t}</dd>
                <dd className="mt-1 text-sm text-[#8A9A90]">{i.r}</dd>
              </div>
            ))}
        </dl>
      ) : null}
      <a
        href={`/membro/${m.slug}/card?tipo=retro`}
        download={`retrospectiva-${m.slug}.png`}
        className="mt-10 inline-block rounded-md bg-[#F7B731] px-5 py-2.5 text-sm font-semibold text-[#05110C] transition hover:bg-[#ffc94d]"
      >
        Baixar a retrospectiva em imagem
      </a>
    </Secao>
  );
}

function PorTime({ n }: { n: NonNullable<Membro["numerosPorTime"]> }) {
  return (
    <Secao
      titulo="Por time"
      sub={
        n.melhor
          ? `Acerta mais nos jogos do ${n.melhor.time} (${n.melhor.aproveitamento}% dos resultados)${n.pior ? ` e erra mais nos do ${n.pior.time} (${n.pior.aproveitamento}%)` : ""}.`
          : "Acerto de resultado nos jogos de cada time."
      }
    >
      <Lista className="grid gap-x-10 gap-y-3 md:grid-cols-2">
        {n.times.slice(0, 16).map((t) => (
          <Item key={t.time} className="flex items-center gap-4">
            <span className="w-32 shrink-0 truncate text-sm font-semibold sm:w-40">{t.time}</span>
            <span className="h-2 flex-1 rounded-full bg-white/[0.06]">
              <Barra pct={t.aproveitamento} className="block h-full rounded-full bg-[#F7B731]/80" />
            </span>
            <span className="w-24 shrink-0 text-right text-xs tabular-nums text-[#8A9A90]">
              {t.aproveitamento}% · {t.jogos} jogos
            </span>
          </Item>
        ))}
      </Lista>
    </Secao>
  );
}
