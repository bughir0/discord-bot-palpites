import type { Metadata } from "next";
import { Led } from "@/components/home/Led";
import { Topo, Rodape } from "@/components/home/Moldura";
import { Podios } from "@/components/estatisticas/Podios";
import { Barras, BarrasDeitadas } from "@/components/estatisticas/Barras";
import { carregarEstatisticas, type Estatisticas } from "@/lib/estatisticas";
import { formatos, type Formatos } from "@/lib/i18n/idioma";
import { idiomaAtual } from "@/lib/i18n/servidor";

/* Estatísticas da comunidade: o "placar" do servidor. Dados do bot, atualizados a cada 5 minutos. */

export const dynamic = "force-dynamic";

type Par = [string, string];

const TEXTOS = {
  pt: {
    metaTitulo: "Estatísticas · Palpito",
    metaDescricao: "Quem mais participa da comunidade: mais ativos, top pontos, eventos, palpites, quiz e uso do bot.",
    rankingsTitulo: "Quem puxa a comunidade",
    rankingsSub: "Os dez primeiros de cada ranking. Troque a aba para ver outro.",
    ativos: (dias: number) => `pessoas ativas nos últimos ${dias} dias`,
    palpitesEm: (rodadas: string) => `palpites em ${rodadas} rodadas`,
    eventosCom: (part: string) => `eventos, com ${part} participações`,
    heroTitulo: "A comunidade em números",
    heroSub: "Quem mais aparece, quem mais pontua e como o servidor usa o Palpito.",
    heroTemporada: (n: number, fim: string) => ` Temporada ${n} até ${fim}.`,
    palpiteiros: "pessoas já palpitaram",
    pessoasEventos: "pessoas foram a eventos",
    mensagens: "mensagens trocadas em eventos",
    quizzes: (perguntas: string) => `quizzes jogados (${perguntas} perguntas no banco)`,
    fichas: (bingos: string) => `fichas de bingo em ${bingos} sorteios`,
    pontosJogo: (membros: string) => `pontos em jogo entre ${membros} membros`,
    carteiras: "carteiras conectadas",
    usosDias: (dias: number) => `usos do bot em ${dias} dias`,
    ritmoTitulo: "Ritmo dos últimos meses",
    ritmoSub: "Mês a mês, desde que o bot começou a guardar cada atividade.",
    esteMes: "este mês",
    ativosMes: "Pessoas ativas por mês",
    uPessoa: ["pessoa", "pessoas"] as Par,
    palpitesMes: "Palpites por mês",
    uPalpite: ["palpite", "palpites"] as Par,
    partMes: "Participações em eventos por mês",
    uPart: ["participação", "participações"] as Par,
    partDica: (mes: string, eventos: number) => `${mes} (${eventos} eventos)`,
    eventosMes: "Eventos realizados por mês",
    uEvento: ["evento", "eventos"] as Par,
    usoTitulo: "Uso do bot",
    usoVazio: "O Palpito começou a contar os comandos agora. Assim que a comunidade usar o bot, os números aparecem aqui.",
    usoSub: (desde: string | null) => `Comandos, botões e formulários usados no Discord. Contando desde ${desde ?? "agora"}.`,
    comandosTop: (dias: number) => `Comandos mais usados em ${dias} dias`,
    nenhumComando: "Nenhum comando usado no período.",
    ultimos14: "Últimos 14 dias",
    hoje: "hoje",
    usosDia: "Usos do bot por dia nos últimos 14 dias",
    uUso: ["uso", "usos"] as Par,
    horaTitulo: "Hora do dia (Brasília)",
    horaPico: "h é o pico",
    usosHora: "Usos do bot por hora do dia",
    horaDica: (h: number) => `${h}h às ${h + 1}h`,
    notaTitulo: "Quer subir nesses rankings?",
    nota1: "Palpite na rodada, apareça nos eventos e jogue o quiz. No Discord, ",
    nota2: " mostra seus números e conquistas, e ",
    nota3: " cria sua página aqui.",
    atualizado: (hora: string) => `Atualizado às ${hora}. Mostramos só o nome e o avatar do Discord.`,
    palpitar: "Palpitar na rodada",
    foraTitulo: "Estatísticas fora do ar",
    foraTexto: "O bot não respondeu agora. Tente de novo em alguns minutos; enquanto isso, a rodada continua aberta.",
    irPalpites: "Ir para os palpites",
  },
  en: {
    metaTitulo: "Stats · Palpito",
    metaDescricao: "Who takes part the most in the community: most active, top points, events, predictions, quiz and bot usage.",
    rankingsTitulo: "Who drives the community",
    rankingsSub: "The top ten in each ranking. Switch tabs to see another one.",
    ativos: (dias: number) => `people active in the last ${dias} days`,
    palpitesEm: (rodadas: string) => `predictions across ${rodadas} rounds`,
    eventosCom: (part: string) => `events, with ${part} entries`,
    heroTitulo: "The community in numbers",
    heroSub: "Who shows up the most, who scores the most and how the server uses Palpito.",
    heroTemporada: (n: number, fim: string) => ` Season ${n} runs until ${fim}.`,
    palpiteiros: "people have made predictions",
    pessoasEventos: "people have joined events",
    mensagens: "messages sent during events",
    quizzes: (perguntas: string) => `quizzes played (${perguntas} questions in the bank)`,
    fichas: (bingos: string) => `bingo tickets across ${bingos} draws`,
    pontosJogo: (membros: string) => `points in play among ${membros} members`,
    carteiras: "wallets connected",
    usosDias: (dias: number) => `bot uses in ${dias} days`,
    ritmoTitulo: "Pace over the last months",
    ritmoSub: "Month by month, since the bot started recording every activity.",
    esteMes: "this month",
    ativosMes: "Active people per month",
    uPessoa: ["person", "people"] as Par,
    palpitesMes: "Predictions per month",
    uPalpite: ["prediction", "predictions"] as Par,
    partMes: "Event entries per month",
    uPart: ["entry", "entries"] as Par,
    partDica: (mes: string, eventos: number) => `${mes} (${eventos} events)`,
    eventosMes: "Events held per month",
    uEvento: ["event", "events"] as Par,
    usoTitulo: "Bot usage",
    usoVazio: "Palpito has just started counting commands. As soon as the community uses the bot, the numbers show up here.",
    usoSub: (desde: string | null) => `Commands, buttons and forms used on Discord. Counting since ${desde ?? "now"}.`,
    comandosTop: (dias: number) => `Most used commands in the last ${dias} days`,
    nenhumComando: "No commands used in this period.",
    ultimos14: "Last 14 days",
    hoje: "today",
    usosDia: "Bot uses per day over the last 14 days",
    uUso: ["use", "uses"] as Par,
    horaTitulo: "Time of day (Brasília)",
    horaPico: "h is the peak",
    usosHora: "Bot uses by hour of the day",
    horaDica: (h: number) => `${h}h to ${h + 1}h`,
    notaTitulo: "Want to climb these rankings?",
    nota1: "Predict the round, show up at events and play the quiz. On Discord, ",
    nota2: " shows your numbers and achievements, and ",
    nota3: " creates your page here.",
    atualizado: (hora: string) => `Updated at ${hora}. We only show your Discord name and avatar.`,
    palpitar: "Predict the round",
    foraTitulo: "Stats are offline",
    foraTexto: "The bot didn't respond just now. Try again in a few minutes; meanwhile, the round is still open.",
    irPalpites: "Go to predictions",
  },
};
type T = (typeof TEXTOS)["pt"];

export async function generateMetadata(): Promise<Metadata> {
  const t = TEXTOS[idiomaAtual()];
  return { title: t.metaTitulo, description: t.metaDescricao };
}

export default async function EstatisticasPage() {
  const idioma = idiomaAtual();
  const t = TEXTOS[idioma];
  const f = formatos(idioma);
  const d = await carregarEstatisticas();
  return (
    <div className="home relative z-10 min-h-screen bg-[#05110C] font-[family-name:var(--fonte-texto)] text-[#F2EFE6]">
      <Topo />
      <main>
        {d ? (
          <>
            <Placar d={d} t={t} f={f} />
            <Numeros d={d} t={t} f={f} />
            <Secao id="rankings" titulo={t.rankingsTitulo} sub={t.rankingsSub}>
              <Podios dados={d} />
            </Secao>
            <Ritmo d={d} t={t} f={f} />
            <UsoDoBot d={d} t={t} f={f} />
            <Nota d={d} t={t} f={f} />
          </>
        ) : (
          <SemDados t={t} />
        )}
      </main>
      <Rodape />
    </div>
  );
}

function Secao({ id, titulo, sub, children }: { id?: string; titulo: string; sub?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="border-t border-white/[0.08] py-20">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <h2 className="font-[family-name:var(--fonte-titulo)] text-4xl font-black leading-none sm:text-5xl">{titulo}</h2>
        {sub ? <p className="mt-3 max-w-xl text-[#C0CAC3]">{sub}</p> : null}
        <div className="mt-10">{children}</div>
      </div>
    </section>
  );
}

type Props = { d: Estatisticas; t: T; f: Formatos };

/* ------------------------------------------------------------------ placar (hero) */
function Placar({ d, t: tx, f }: Props) {
  const t = d.totais;
  const casas = [
    { valor: t.ativos30, rotulo: tx.ativos(d.diasAtivos) },
    { valor: t.palpites, rotulo: tx.palpitesEm(f.numero(t.rodadas)) },
    { valor: t.eventos, rotulo: tx.eventosCom(f.numero(t.participacoes)) },
  ];
  return (
    <section className="home-gramado relative overflow-hidden">
      <div aria-hidden="true" className="home-refletor pointer-events-none absolute inset-0" />
      <div className="relative mx-auto max-w-6xl px-5 pb-16 pt-14 sm:px-8 sm:pt-20">
        <h1 className="font-[family-name:var(--fonte-titulo)] text-5xl font-black leading-[0.95] sm:text-7xl">{tx.heroTitulo}</h1>
        <p className="mt-4 max-w-xl text-lg text-[#C0CAC3]">
          {tx.heroSub}
          {d.temporada ? tx.heroTemporada(d.temporada.numero, f.dataCurta(d.temporada.fim)) : ""}
        </p>

        <div className="mt-12 grid overflow-hidden rounded-2xl bg-black/50 ring-1 ring-white/[0.1] sm:grid-cols-3">
          {casas.map((c, i) => (
            <div key={i} className={`px-6 py-7 sm:px-7 ${i > 0 ? "border-t border-white/[0.08] sm:border-l sm:border-t-0" : ""}`}>
              <Led
                texto={String(c.valor)}
                acender={i === 0}
                cor={i === 0 ? "#F7B731" : "#F2EFE6"}
                rotulo={f.numero(c.valor)}
                className="h-12 w-auto max-w-full sm:h-14"
              />
              <p className="mt-4 text-sm text-[#C0CAC3]">{c.rotulo}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ números de apoio */
function Numeros({ d, t: tx, f }: Props) {
  const t = d.totais;
  const itens = [
    { n: t.palpiteiros, r: tx.palpiteiros },
    { n: t.pessoasEmEventos, r: tx.pessoasEventos },
    { n: t.mensagensEmEventos, r: tx.mensagens },
    { n: t.quizzesJogados, r: tx.quizzes(f.numero(t.perguntas)) },
    { n: t.fichasBingo, r: tx.fichas(f.numero(t.bingos)) },
    { n: t.pontosEmJogo, r: tx.pontosJogo(f.numero(t.membrosComPontos)) },
    { n: t.carteiras, r: tx.carteiras },
    { n: t.usos30, r: tx.usosDias(d.diasAtivos) },
  ];
  return (
    <section className="border-t border-white/[0.08]">
      <dl className="mx-auto grid max-w-6xl grid-cols-2 gap-x-6 gap-y-8 px-5 py-12 sm:px-8 md:grid-cols-4">
        {itens.map((i) => (
          <div key={i.r}>
            <dt className="sr-only">{i.r}</dt>
            <dd className="font-[family-name:var(--fonte-titulo)] text-3xl font-black tabular-nums sm:text-4xl">{f.numero(i.n)}</dd>
            <dd className="mt-1 text-sm text-[#8A9A90]">{i.r}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/* ------------------------------------------------------------------ ritmo mensal */
function Ritmo({ d, t, f }: Props) {
  return (
    <Secao titulo={t.ritmoTitulo} sub={t.ritmoSub}>
      <div className="grid gap-6 md:grid-cols-2">
        <Cartao f={f} titulo={t.ativosMes} valor={d.mensal.at(-1)?.ativos ?? 0} sufixo={t.esteMes}>
          <Barras
            rotuloA11y={t.ativosMes}
            unidade={t.uPessoa}
            destacarUltimo
            pontos={d.mensal.map((m) => ({ rotulo: f.mesCurto(m.mes), valor: m.ativos }))}
          />
        </Cartao>
        <Cartao f={f} titulo={t.palpitesMes} valor={d.mensal.at(-1)?.palpites ?? 0} sufixo={t.esteMes}>
          <Barras
            rotuloA11y={t.palpitesMes}
            unidade={t.uPalpite}
            destacarUltimo
            pontos={d.mensal.map((m) => ({ rotulo: f.mesCurto(m.mes), valor: m.palpites }))}
          />
        </Cartao>
        <Cartao f={f} titulo={t.partMes} valor={d.mensal.at(-1)?.participacoes ?? 0} sufixo={t.esteMes}>
          <Barras
            rotuloA11y={t.partMes}
            unidade={t.uPart}
            destacarUltimo
            pontos={d.mensal.map((m) => ({ rotulo: f.mesCurto(m.mes), valor: m.participacoes, dica: t.partDica(f.mesCurto(m.mes), m.eventos) }))}
          />
        </Cartao>
        <Cartao f={f} titulo={t.eventosMes} valor={d.mensal.at(-1)?.eventos ?? 0} sufixo={t.esteMes}>
          <Barras
            rotuloA11y={t.eventosMes}
            unidade={t.uEvento}
            destacarUltimo
            pontos={d.mensal.map((m) => ({ rotulo: f.mesCurto(m.mes), valor: m.eventos }))}
          />
        </Cartao>
      </div>
    </Secao>
  );
}

function Cartao({ f, titulo, valor, sufixo, children }: { f: Formatos; titulo: string; valor?: number; sufixo?: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl bg-[#0A1C15] p-6 ring-1 ring-white/[0.08]">
      <div className="mb-6 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 className="font-semibold">{titulo}</h3>
        {valor !== undefined ? (
          <p className="text-sm text-[#8A9A90]">
            <span className="font-[family-name:var(--fonte-titulo)] text-2xl font-black text-[#F7B731]">{f.numero(valor)}</span> {sufixo}
          </p>
        ) : null}
      </div>
      {children}
    </div>
  );
}

/* ------------------------------------------------------------------ uso do bot */
function UsoDoBot({ d, t: tx, f }: Props) {
  const t = d.totais;
  if (t.usos === 0) {
    return (
      <Secao titulo={tx.usoTitulo} sub={tx.usoVazio}>
        <div />
      </Secao>
    );
  }
  const horaPico = d.porHora.indexOf(Math.max(...d.porHora));
  return (
    <Secao titulo={tx.usoTitulo} sub={tx.usoSub(t.usoDesde ? f.dataCurta(t.usoDesde) : null)}>
      <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr] lg:items-start">
        <Cartao f={f} titulo={tx.comandosTop(d.diasAtivos)}>
          {d.comandos.length ? (
            <BarrasDeitadas itens={d.comandos.map((c) => ({ nome: c.nome, valor: c.usos }))} />
          ) : (
            <p className="text-sm text-[#8A9A90]">{tx.nenhumComando}</p>
          )}
        </Cartao>
        <div className="grid gap-6">
          <Cartao f={f} titulo={tx.ultimos14} valor={d.ultimosDias.at(-1)?.usos ?? 0} sufixo={tx.hoje}>
            <Barras
              altura={140}
              rotuloA11y={tx.usosDia}
              unidade={tx.uUso}
              destacarUltimo
              pontos={d.ultimosDias.map((x) => ({ rotulo: x.dia.slice(8, 10), valor: x.usos, dica: f.dataCurta(x.dia) }))}
            />
          </Cartao>
          <Cartao f={f} titulo={tx.horaTitulo} valor={horaPico} sufixo={tx.horaPico}>
            <Barras
              altura={110}
              rotuloA11y={tx.usosHora}
              unidade={tx.uUso}
              pontos={d.porHora.map((n, h) => ({ rotulo: `${h}h`, valor: n, dica: tx.horaDica(h) }))}
            />
          </Cartao>
        </div>
      </div>
    </Secao>
  );
}

/* ------------------------------------------------------------------ rodapé da página */
function Nota({ d, t, f }: Props) {
  const hora = f.hora(d.geradoEm);
  return (
    <section className="mx-auto max-w-6xl px-5 pb-20 sm:px-8">
      <div className="flex flex-col gap-4 rounded-2xl bg-[#0A1C15] p-7 ring-1 ring-white/[0.08] sm:flex-row sm:items-center sm:justify-between sm:p-8">
        <div>
          <h2 className="font-[family-name:var(--fonte-titulo)] text-2xl font-black">{t.notaTitulo}</h2>
          <p className="mt-1 text-[#C0CAC3]">
            {t.nota1}
            <code className="text-[#F2EFE6]">/perfil</code>
            {t.nota2}
            <code className="text-[#F2EFE6]">/preferencias perfil-no-site:True</code>
            {t.nota3}
          </p>
          <p className="mt-3 text-xs text-[#8A9A90]">{t.atualizado(hora)}</p>
        </div>
        <a href="/palpites" className="shrink-0 rounded-md bg-[#F7B731] px-5 py-2.5 text-center text-sm font-semibold text-[#05110C] transition hover:bg-[#ffc94d]">
          {t.palpitar}
        </a>
      </div>
    </section>
  );
}

function SemDados({ t }: { t: T }) {
  return (
    <section className="mx-auto max-w-2xl px-5 py-32 text-center sm:px-8">
      <h1 className="font-[family-name:var(--fonte-titulo)] text-5xl font-black">{t.foraTitulo}</h1>
      <p className="mt-4 text-[#C0CAC3]">{t.foraTexto}</p>
      <a href="/palpites" className="mt-8 inline-block rounded-md bg-[#F7B731] px-5 py-2.5 text-sm font-semibold text-[#05110C] transition hover:bg-[#ffc94d]">
        {t.irPalpites}
      </a>
    </section>
  );
}
