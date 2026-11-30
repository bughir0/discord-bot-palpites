import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Led } from "@/components/home/Led";
import { Barras } from "@/components/estatisticas/Barras";
import { Pagina, Secao, Rosto } from "@/components/comunidade/Base";
import { Compartilhar } from "@/components/comunidade/Compartilhar";
import { carregarMembro, type Membro } from "@/lib/comunidade";
import { Lista, Item, Contador, Barra } from "@/components/anim/Anim";
import { formatos, type Idioma } from "@/lib/i18n/idioma";
import { idiomaAtual } from "@/lib/i18n/servidor";
import { conquista, doBot } from "@/lib/i18n/bot";

/* Perfil público de um membro (só aparece para quem ativou com /preferencias perfil-no-site). */

export const dynamic = "force-dynamic";

const TEXTOS = {
  pt: {
    naoEncontrado: "Perfil não encontrado · Palpito",
    metaDescricao: (saldo: string, exatos: number, eventos: number, conquistas: number) =>
      `${saldo} pts · ${exatos} placares exatos · ${eventos} eventos · ${conquistas} conquistas no Palpito.`,
    noPalpito: (nome: string) => `${nome} no Palpito`,
    reiDaRodada: "Rei da rodada",
    noRanking: (pos: string) => `${pos} no ranking de pontos`,
    semPontos: "Ainda sem pontos nesta temporada",
    noMes: (pos: string) => ` (${pos} no mês)`,
    desde: (d: string) => ` · na comunidade desde ${d}`,
    naCarteira: "pontos na carteira",
    diaSeguido: "dia seguido participando",
    diasSeguidos: "dias seguidos participando",
    dia: "dia",
    dias: "dias",
    semSequencia: (melhor: string) => `sem sequência agora · melhor: ${melhor}`,
    conquistasLiberadas: (total: string) => `de ${total} conquistas liberadas`,
    compararCom: "Comparar com outro perfil",
    numeros: "Números",
    numerosSub: "Tudo o que essa pessoa já fez na comunidade.",
    rodada: "rodada",
    rodadas: "rodadas",
    palpitesEm: (rodadas: string) => `palpites em ${rodadas}`,
    pontosPalpites: "pontos em palpites",
    placarExato: "placar exato",
    placaresExatos: "placares exatos",
    mensagem: "mensagem",
    mensagens: "mensagens",
    eventos: (msgs: string) => `eventos · ${msgs}`,
    podio: "pódio",
    podios: "pódios",
    quizzes: (podios: string) => `quizzes · ${podios}`,
    fichas: (vitorias: number) => `fichas de bingo${vitorias ? ` · ${vitorias} vitória(s)` : ""}`,
    duelos: (jogados: string) => `duelos vencidos de ${jogados}`,
    diasAtivos: "dias com participação",
    figurinhas: (total: string) => `de ${total} figurinhas no álbum`,
    vezRei: "vez rei da rodada",
    vezesRei: "vezes rei da rodada",
    porRodada: "Pontos por rodada",
    melhorRodada: (rodada: number, pontos: string, exatos: string) => `Melhor rodada: a ${rodada}ª, com ${pontos} pontos e ${exatos}.`,
    a11yBarras: "Pontos de palpite por rodada",
    ponto: "ponto",
    pontos: "pontos",
    naoPalpitou: (rodada: string) => `${rodada} (não palpitou)`,
    conquistas: "Conquistas",
    conquistasSub: (ganhas: string, total: string) => `${ganhas} de ${total}. As apagadas mostram quanto falta.`,
    liberada: " (liberada)",
    temporadasPassadas: "Temporadas passadas",
    publico: (nome: string) => `Este perfil é público porque ${nome} ativou no Discord. Para tirar do ar:`,
    // Retrospectiva
    vez: "vez",
    vezes: "vezes",
    palpitou: (vezes: string, pontos: string) => `palpitou ${vezes} e fez ${pontos}`,
    cravou: (exatos: string) => `cravou ${exatos}`,
    esteve: (eventos: string) => `esteve em ${eventos}`,
    evento: "evento",
    eventosPl: "eventos",
    somou: (pontos: string, fonte: string | null) => `somou ${pontos} na carteira${fonte ? `, a maior parte vindo de ${fonte}` : ""}`,
    retroTitulo: (temporada: string) => `Retrospectiva da ${temporada.toLowerCase()}`,
    retroSub: (inicio: string, fim: string) => `De ${inicio} até agora. A temporada fecha em ${fim}.`,
    nestaTemporada: (nome: string) => `Nesta temporada, ${nome} `,
    e: " e ",
    retroMelhor: (rodada: number, pontos: string) => `Melhor rodada: a ${rodada}ª, com ${pontos}.`,
    acertados: "dos resultados acertados",
    porPalpite: (media: string) => `pontos por palpite (comunidade: ${media})`,
    favorito: (vezes: string) => `placar favorito, palpitado ${vezes}`,
    timeMais: "time que mais apareceu nos palpites",
    zebra: (jogo: string, nome: string) => `acertaram o resultado de ${jogo}, cravado por ${nome}`,
    baixarRetro: "Baixar a retrospectiva em imagem",
    retroArquivo: "retrospectiva",
    // Por time
    porTime: "Por time",
    porTimeMelhor: (melhor: string, pctMelhor: number, pior: string | null, pctPior: number | null) =>
      `Acerta mais nos jogos do ${melhor} (${pctMelhor}% dos resultados)${pior ? ` e erra mais nos do ${pior} (${pctPior}%)` : ""}.`,
    porTimeSub: "Acerto de resultado nos jogos de cada time.",
    jogos: (n: number) => `${n} jogos`,
  },
  en: {
    naoEncontrado: "Profile not found · Palpito",
    metaDescricao: (saldo: string, exatos: number, eventos: number, conquistas: number) =>
      `${saldo} pts · ${exatos} exact score${exatos === 1 ? "" : "s"} · ${eventos} event${eventos === 1 ? "" : "s"} · ${conquistas} achievement${conquistas === 1 ? "" : "s"} on Palpito.`,
    noPalpito: (nome: string) => `${nome} on Palpito`,
    reiDaRodada: "Round King",
    noRanking: (pos: string) => `${pos} in the points standings`,
    semPontos: "No points yet this season",
    noMes: (pos: string) => ` (${pos} this month)`,
    desde: (d: string) => ` · in the community since ${d}`,
    naCarteira: "points in the wallet",
    diaSeguido: "day in a row taking part",
    diasSeguidos: "days in a row taking part",
    dia: "day",
    dias: "days",
    semSequencia: (melhor: string) => `no streak right now · best: ${melhor}`,
    conquistasLiberadas: (total: string) => `of ${total} achievements unlocked`,
    compararCom: "Compare with another profile",
    numeros: "Numbers",
    numerosSub: "Everything this person has done in the community.",
    rodada: "round",
    rodadas: "rounds",
    palpitesEm: (rodadas: string) => `predictions in ${rodadas}`,
    pontosPalpites: "prediction points",
    placarExato: "exact score",
    placaresExatos: "exact scores",
    mensagem: "message",
    mensagens: "messages",
    eventos: (msgs: string) => `events · ${msgs}`,
    podio: "podium",
    podios: "podiums",
    quizzes: (podios: string) => `quizzes · ${podios}`,
    fichas: (vitorias: number) => `bingo tickets${vitorias ? ` · ${vitorias} win${vitorias === 1 ? "" : "s"}` : ""}`,
    duelos: (jogados: string) => `duels won out of ${jogados}`,
    diasAtivos: "days taking part",
    figurinhas: (total: string) => `of ${total} stickers in the album`,
    vezRei: "time as Round King",
    vezesRei: "times as Round King",
    porRodada: "Points per round",
    melhorRodada: (rodada: number, pontos: string, exatos: string) => `Best round: round ${rodada}, with ${pontos} points and ${exatos}.`,
    a11yBarras: "Prediction points per round",
    ponto: "point",
    pontos: "points",
    naoPalpitou: (rodada: string) => `${rodada} (no predictions)`,
    conquistas: "Achievements",
    conquistasSub: (ganhas: string, total: string) => `${ganhas} of ${total}. Faded ones show how far there is to go.`,
    liberada: " (unlocked)",
    temporadasPassadas: "Past seasons",
    publico: (nome: string) => `This profile is public because ${nome} turned it on in Discord. To take it down:`,
    // Retrospectiva
    vez: "time",
    vezes: "times",
    palpitou: (vezes: string, pontos: string) => `predicted ${vezes} and scored ${pontos}`,
    cravou: (exatos: string) => `nailed ${exatos}`,
    esteve: (eventos: string) => `joined ${eventos}`,
    evento: "event",
    eventosPl: "events",
    somou: (pontos: string, fonte: string | null) => `added ${pontos} to the wallet${fonte ? `, mostly from ${fonte}` : ""}`,
    retroTitulo: (temporada: string) => `${temporada} recap`,
    retroSub: (inicio: string, fim: string) => `From ${inicio} until now. The season ends on ${fim}.`,
    nestaTemporada: (nome: string) => `This season, ${nome} `,
    e: " and ",
    retroMelhor: (rodada: number, pontos: string) => `Best round: round ${rodada}, with ${pontos}.`,
    acertados: "of results right",
    porPalpite: (media: string) => `points per prediction (community: ${media})`,
    favorito: (vezes: string) => `favorite score, predicted ${vezes}`,
    timeMais: "team that showed up most in predictions",
    zebra: (jogo: string, nome: string) => `got the result of ${jogo} right, and ${nome} nailed it`,
    baixarRetro: "Download the recap as an image",
    retroArquivo: "recap",
    // Por time
    porTime: "By team",
    porTimeMelhor: (melhor: string, pctMelhor: number, pior: string | null, pctPior: number | null) =>
      `Gets the most right in ${melhor} matches (${pctMelhor}% of results)${pior ? ` and the most wrong in ${pior} matches (${pctPior}%)` : ""}.`,
    porTimeSub: "Result hit rate in each team's matches.",
    jogos: (n: number) => `${n} match${n === 1 ? "" : "es"}`,
  },
};

const sufixoLang = (idioma: Idioma, junta: "?" | "&") => (idioma === "en" ? `${junta}lang=en` : "");

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const idioma = idiomaAtual();
  const tx = TEXTOS[idioma];
  const f = formatos(idioma);
  const m = await carregarMembro(params.slug);
  if (!m) return { title: tx.naoEncontrado };
  const t = m.metricas;
  const descricao = tx.metaDescricao(f.numero(t.saldo), t.exatos, t.eventos, m.conquistas.filter((c) => c.obtida).length);
  const imagem = `/membro/${m.slug}/card${sufixoLang(idioma, "?")}`;
  return {
    title: `${m.pessoa.nome} · Palpito`,
    description: descricao,
    openGraph: { title: tx.noPalpito(m.pessoa.nome), description: descricao, images: [{ url: imagem, width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", title: tx.noPalpito(m.pessoa.nome), description: descricao, images: [imagem] },
  };
}

export default async function MembroPage({ params }: { params: { slug: string } }) {
  const idioma = idiomaAtual();
  const tx = TEXTOS[idioma];
  const f = formatos(idioma);
  const pl = f.pl;
  const bruto = await carregarMembro(params.slug);
  if (!bruto) notFound();
  const m: Membro = { ...bruto, conquistas: bruto.conquistas.map((c) => conquista(c, idioma)) };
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
                  {v.titulo ? doBot(v.titulo, idioma) : tx.reiDaRodada}
                </p>
              ) : null}
              <h1 className="break-words font-[family-name:var(--fonte-titulo)] text-5xl font-black leading-[0.95] sm:text-7xl">
                {v?.selo ? <span aria-hidden="true">{v.selo} </span> : null}
                {m.pessoa.nome}
              </h1>
              <p className="mt-3 text-[#C0CAC3]">
                {t.posicao ? tx.noRanking(f.posicao(t.posicao)) : tx.semPontos}
                {m.divisao ? ` · ${m.divisao.nome}${m.divisao.posicao ? tx.noMes(f.posicao(m.divisao.posicao)) : ""}` : ""}
                {t.desde ? tx.desde(f.dataCurta(t.desde)) : ""}
              </p>
            </div>
          </div>

          <div className="mt-10 grid overflow-hidden rounded-2xl bg-black/50 ring-1 ring-white/[0.1] sm:grid-cols-3">
            {[
              { v: t.saldo, r: tx.naCarteira, acende: true },
              { v: t.sequencia, r: t.sequencia ? (t.sequencia === 1 ? tx.diaSeguido : tx.diasSeguidos) : tx.semSequencia(pl(t.melhorSequencia, tx.dia, tx.dias)) },
              { v: ganhas.length, r: tx.conquistasLiberadas(f.numero(m.conquistas.length)) },
            ].map((c, i) => (
              <div key={i} className={`px-6 py-7 ${i > 0 ? "border-t border-white/[0.08] sm:border-l sm:border-t-0" : ""}`}>
                <Led texto={String(c.v)} acender={c.acende} cor={c.acende ? "#F7B731" : "#F2EFE6"} rotulo={f.numero(c.v)} className="h-11 w-auto max-w-full sm:h-12" />
                <p className="mt-4 text-sm text-[#C0CAC3]">{c.r}</p>
              </div>
            ))}
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Compartilhar slug={m.slug} nome={m.pessoa.nome} />
            <a href={`/comparar?a=${m.slug}`} className="text-sm font-semibold text-[#C0CAC3] underline decoration-white/20 underline-offset-4 transition hover:text-[#F2EFE6] hover:decoration-[#F7B731]">
              {tx.compararCom}
            </a>
          </div>
        </div>
      </section>

      {m.retrospectiva ? <Retrospectiva m={m} idioma={idioma} /> : null}

      <Secao titulo={tx.numeros} sub={tx.numerosSub}>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-8 md:grid-cols-4">
          {[
            { n: t.palpites, r: tx.palpitesEm(pl(t.rodadas, tx.rodada, tx.rodadas)) },
            { n: t.pontosPalpites, r: tx.pontosPalpites },
            { n: t.exatos, r: t.exatos === 1 ? tx.placarExato : tx.placaresExatos },
            { n: t.eventos, r: tx.eventos(pl(t.mensagensEventos, tx.mensagem, tx.mensagens)) },
            { n: t.quizzes, r: tx.quizzes(pl(t.podiosQuiz, tx.podio, tx.podios)) },
            { n: t.fichasBingo, r: tx.fichas(t.bingosGanhos) },
            { n: t.duelosVencidos, r: tx.duelos(f.numero(t.duelosJogados)) },
            { n: t.diasAtivos, r: tx.diasAtivos },
            ...(m.album?.tenho ? [{ n: m.album.tenho, r: tx.figurinhas(f.numero(m.album.total)) }] : []),
            ...(v?.vezesRei ? [{ n: v.vezesRei, r: v.vezesRei === 1 ? tx.vezRei : tx.vezesRei }] : []),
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
          titulo={tx.porRodada}
          sub={
            t.melhorRodada
              ? tx.melhorRodada(t.melhorRodada.numero, f.numero(t.melhorRodada.pontos), pl(t.melhorRodada.exatos, tx.placarExato, tx.placaresExatos))
              : undefined
          }
        >
          <div className="rounded-2xl bg-[#0A1C15] p-6 ring-1 ring-white/[0.08]">
            <Barras
              rotuloA11y={tx.a11yBarras}
              unidade={[tx.ponto, tx.pontos]}
              pontos={m.historico.map((h) => ({ rotulo: f.rodadaCurta(h.numero), valor: h.pontos, dica: h.jogou ? f.rodada(h.numero) : tx.naoPalpitou(f.rodada(h.numero)) }))}
            />
          </div>
        </Secao>
      ) : null}

      {m.numerosPorTime?.times.length ? <PorTime n={m.numerosPorTime} idioma={idioma} /> : null}

      <Secao titulo={tx.conquistas} sub={tx.conquistasSub(f.numero(ganhas.length), f.numero(m.conquistas.length))}>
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
                  {c.obtida ? <span className="sr-only">{tx.liberada}</span> : null}
                </p>
                <p className="text-sm text-[#8A9A90]">{c.descricao}</p>
                {!c.obtida ? (
                  <div className="mt-3 flex items-center gap-3">
                    <span className="h-1.5 flex-1 rounded-full bg-white/[0.06]">
                      <Barra pct={(c.progresso / c.alvo) * 100} className="block h-full rounded-full bg-[#F7B731]/70" />
                    </span>
                    <span className="text-xs tabular-nums text-[#8A9A90]">
                      {f.numero(c.progresso)}/{f.numero(c.alvo)}
                    </span>
                  </div>
                ) : null}
              </div>
            </Item>
          ))}
        </Lista>
      </Secao>

      {t.temporadas.length ? (
        <Secao titulo={tx.temporadasPassadas}>
          <ul className="flex flex-wrap gap-3">
            {t.temporadas.map((s) => (
              <li key={s.numero} className="rounded-2xl bg-[#0A1C15] px-5 py-4 ring-1 ring-white/[0.08]">
                <p className="text-sm text-[#8A9A90]">{f.temporada(s.numero)}</p>
                <p className="font-[family-name:var(--fonte-titulo)] text-2xl font-black">
                  {f.posicao(s.posicao)} <span className="text-base font-semibold text-[#C0CAC3]">· {f.numero(s.pontos)} pts</span>
                </p>
              </li>
            ))}
          </ul>
        </Secao>
      ) : null}

      <section className="mx-auto max-w-6xl px-5 pb-20 sm:px-8">
        <p className="text-sm text-[#8A9A90]">
          {tx.publico(m.pessoa.nome)} <code className="text-[#F2EFE6]">/preferencias perfil-no-site:False</code>.
        </p>
      </section>
    </Pagina>
  );
}

function Retrospectiva({ m, idioma }: { m: Membro; idioma: Idioma }) {
  const tx = TEXTOS[idioma];
  const f = formatos(idioma);
  const pl = f.pl;
  const decimal = (n: number) => (idioma === "en" ? String(n) : String(n).replace(".", ","));
  const r = m.retrospectiva!;
  const x = m.retrospectivaCompleta;
  const frases = [
    r.palpites ? tx.palpitou(pl(r.palpites, tx.vez, tx.vezes), pl(r.pontosPalpites, tx.ponto, tx.pontos)) : null,
    r.exatos ? tx.cravou(pl(r.exatos, tx.placarExato, tx.placaresExatos)) : null,
    r.eventos ? tx.esteve(pl(r.eventos, tx.evento, tx.eventosPl)) : null,
    r.pontosGanhos ? tx.somou(pl(r.pontosGanhos, tx.ponto, tx.pontos), r.principalFonte ? doBot(r.principalFonte, idioma) : null) : null,
  ].filter(Boolean) as string[];
  if (!frases.length) return null;
  return (
    <Secao titulo={tx.retroTitulo(f.temporada(r.temporada))} sub={tx.retroSub(f.dataCurta(r.inicio), f.dataCurta(r.fim))}>
      <p className="max-w-3xl font-[family-name:var(--fonte-titulo)] text-2xl font-black leading-tight sm:text-3xl">
        {tx.nestaTemporada(m.pessoa.nome)}
        {frases.slice(0, -1).join(", ")}
        {frases.length > 1 ? tx.e : ""}
        {frases.at(-1)}.
      </p>
      {r.melhorRodada ? (
        <p className="mt-4 text-lg text-[#C0CAC3]">{tx.retroMelhor(r.melhorRodada.numero, pl(r.melhorRodada.pontos, tx.ponto, tx.pontos))}</p>
      ) : null}
      {x && !x.vazio ? (
        <dl className="mt-10 grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
          {[
            x.aproveitamento != null ? { t: `${x.aproveitamento}%`, r: tx.acertados } : null,
            x.mediaPorPalpite != null ? { t: decimal(x.mediaPorPalpite), r: tx.porPalpite(decimal(x.mediaComunidade ?? 0)) } : null,
            x.placarFavorito ? { t: x.placarFavorito.placar, r: tx.favorito(pl(x.placarFavorito.vezes, tx.vez, tx.vezes)) } : null,
            x.timeMaisPalpitado ? { t: x.timeMaisPalpitado.time, r: tx.timeMais } : null,
            x.zebra ? { t: `${x.zebra.pct}%`, r: tx.zebra(x.zebra.jogo, m.pessoa.nome) } : null,
            x.vezesRei ? { t: String(x.vezesRei), r: x.vezesRei === 1 ? tx.vezRei : tx.vezesRei } : null,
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
        href={`/membro/${m.slug}/card?tipo=retro${sufixoLang(idioma, "&")}`}
        download={`${tx.retroArquivo}-${m.slug}.png`}
        className="mt-10 inline-block rounded-md bg-[#F7B731] px-5 py-2.5 text-sm font-semibold text-[#05110C] transition hover:bg-[#ffc94d]"
      >
        {tx.baixarRetro}
      </a>
    </Secao>
  );
}

function PorTime({ n, idioma }: { n: NonNullable<Membro["numerosPorTime"]>; idioma: Idioma }) {
  const tx = TEXTOS[idioma];
  return (
    <Secao
      titulo={tx.porTime}
      sub={n.melhor ? tx.porTimeMelhor(n.melhor.time, n.melhor.aproveitamento, n.pior?.time ?? null, n.pior?.aproveitamento ?? null) : tx.porTimeSub}
    >
      <Lista className="grid gap-x-10 gap-y-3 md:grid-cols-2">
        {n.times.slice(0, 16).map((t) => (
          <Item key={t.time} className="flex items-center gap-4">
            <span className="w-32 shrink-0 truncate text-sm font-semibold sm:w-40">{t.time}</span>
            <span className="h-2 flex-1 rounded-full bg-white/[0.06]">
              <Barra pct={t.aproveitamento} className="block h-full rounded-full bg-[#F7B731]/80" />
            </span>
            <span className="w-24 shrink-0 text-right text-xs tabular-nums text-[#8A9A90]">
              {t.aproveitamento}% · {tx.jogos(t.jogos)}
            </span>
          </Item>
        ))}
      </Lista>
    </Secao>
  );
}
