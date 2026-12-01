import { Led } from "@/components/home/Led";
import { ATUALIZACOES } from "@/lib/novidades";
import { Contagem } from "@/components/home/Contagem";
import { Escudo } from "@/components/home/Escudo";
import { Passos } from "@/components/home/Passos";
import { Topo, Rodape } from "@/components/home/Moldura";
import { carregarPublico, diaCurto as diaCurtoPt, diaLongo as diaLongoPt, hora as horaPt, type JogoPublico, type Publico } from "@/lib/publico";
import { formatos, type Idioma } from "@/lib/i18n/idioma";
import { idiomaAtual } from "@/lib/i18n/servidor";
import { carregarConvite } from "@/lib/bot";
import { SERVIDOR_OFICIAL } from "@/lib/links";

/* Home do Palpito: "jogo noturno", o mesmo visual do site de palpites (gramado à noite + LED de placar). */

export const dynamic = "force-dynamic";

const TEXTOS = {
  pt: {
    comoFuncionaSub: "Do login ao prêmio em três passos.",
    comoFunciona: "Como funciona",
    adicionar: "Adicionar ao seu servidor",
    servidorOficial: "Entrar no servidor oficial",
    servidores: (n: number) => `${n} ${n === 1 ? "servidor joga" : "servidores jogam"} a mesma liga`,
    heroTitulo: "O bolão do Brasileirão da comunidade",
    heroTexto: "Crava o placar de cada jogo da rodada, de graça ou valendo pimentinhas e CHZ. Vale no site e no Discord, com a mesma conta.",
    palpitarAgora: "Palpitar agora",
    rodadaRotulo: "rodada",
    rodadaValor: (n: number) => `${n}ª`,
    jogos: "jogos",
    palpitesCravados: "palpites cravados",
    torcedores: "torcedores",
    proximoJogo: "Próximo jogo",
    paraOApito: "para o apito",
    placarACravar: "Placar a cravar",
    cravarEsseJogo: "Cravar esse jogo",
    placar: "Placar",
    nenhumJogo: "Nenhum jogo aberto agora. A próxima rodada abre no Discord e aparece aqui.",
    semDados: "Entra no site de palpites pra ver os jogos da rodada.",
    irParaPalpites: "Ir para os palpites →",
    jogosDaRodada: "Jogos da rodada",
    encerrado: "encerrado",
    modos: {
      gratis: {
        nome: "Palpito Grátis",
        unidadeExato: "pts no placar exato",
        vencedor: (n: number) => `${n} pt só no vencedor`,
        texto: "Não custa nada. Os pontos contam no ranking da rodada e da temporada.",
      },
      pimentinhas: {
        nome: "Palpito Pimentinhas",
        vencedor: (n: number) => `${n}× só no vencedor`,
        texto: "Você coloca pimentinhas (os pontos da comunidade) no palpite. Errou, elas ficam pelo caminho.",
      },
      chz: {
        nome: "Palpito CHZ/Fan Token",
        vencedor: (n: number) => `${n}× só no vencedor`,
        semMult: "multiplicador no painel",
        texto: (rede: string | null) => `Só no site: aposta CHZ da sua carteira verificada${rede ? `, na ${rede}` : ""}. Depósito, saldo e saque ficam na Conta CHZ.`,
      },
      unidadeMult: "no placar exato",
    },
    modosSub: "O placar é um só e vale pros três modos. Muda o que você coloca em jogo.",
    modosTitulo: "Três jeitos de palpitar",
    rodadaAberta: "Os jogos abertos aceitam palpite até o apito.",
    rodadaEncerrada: "Rodada encerrada. A próxima abre no Discord.",
    rodadaTitulo: (n: number | null) => (n !== null ? `${n}ª rodada` : "Rodada"),
    abrirNoSite: "Abrir no site de palpites →",
    recursos: [
      { nome: "Palpites da rodada", cmd: "/palpite", texto: "Os botões dos três modos na mensagem da rodada, com o escudo de cada time." },
      { nome: "Quiz ao vivo", cmd: "no chat", texto: "Perguntas no chat valendo pimentinhas para quem acerta." },
      { nome: "Pontos e loja", cmd: "/loja", texto: "As pimentinhas que você ganha viram prêmios na loja da comunidade." },
      { nome: "Eventos e bingo", cmd: "no chat", texto: "Participar dos eventos da comunidade rende pimentinhas, e o bingo roda com cartelas no chat." },
      { nome: "Ranking", cmd: "/ranking", texto: "Classificação da rodada e geral, também no site de palpites." },
      { nome: "Ajuda e atendimento", cmd: "/ajuda", texto: "Tutorial de tudo dentro do Discord e ticket para falar com a equipe." },
    ],
    discordSub: "O Palpito é um bot do servidor da comunidade. O site é a vitrine; o jogo acontece lá.",
    discordTitulo: "No Discord tem mais",
    estatisticasTitulo: "Estatísticas da comunidade",
    estatisticasTexto: "Mais ativos, top pontos, quem mais vai aos eventos e como o servidor usa o bot.",
    verRankings: "Ver os rankings",
    cartoes: [
      { href: "/rodada", titulo: "Rodada ao vivo", texto: "Placar de cada jogo, o que a comunidade palpitou e quem lidera a rodada." },
      { href: "/hall-da-fama", titulo: "Hall da fama", texto: "Campeões de cada temporada e os recordes que ninguém bateu ainda." },
      { href: "/agenda", titulo: "Agenda", texto: "Próximos jogos e sorteios, com botão para pôr na agenda do celular." },
      { href: "/novidades", titulo: "Novidades", texto: `Última atualização: ${ATUALIZACOES[0].titulo.toLowerCase()}.` },
      { href: "/documentacao", titulo: "Documentação", texto: "Como tudo funciona e todos os comandos do bot, com busca." },
    ],
    equipeTitulo: "Área da equipe",
    equipeTexto: "Painel do quiz ao vivo e administração. Entra com usuário e senha da equipe.",
    entrarPainel: "Entrar no painel →",
  },
  en: {
    comoFuncionaSub: "From login to prize in three steps.",
    comoFunciona: "How it works",
    adicionar: "Add to your server",
    servidorOficial: "Join the official server",
    servidores: (n: number) => `${n} ${n === 1 ? "server plays" : "servers play"} the same league`,
    heroTitulo: "The community's Brasileirão prediction game",
    heroTexto: "Predict the score of every game in the round, for free or with Pimentinhas and CHZ on the line. It works on the site and on Discord, with the same account.",
    palpitarAgora: "Predict now",
    rodadaRotulo: "round",
    rodadaValor: (n: number) => String(n),
    jogos: "games",
    palpitesCravados: "predictions made",
    torcedores: "fans",
    proximoJogo: "Next game",
    paraOApito: "to kickoff",
    placarACravar: "Score to predict",
    cravarEsseJogo: "Predict this game",
    placar: "Score",
    nenhumJogo: "No games open right now. The next round opens on Discord and shows up here.",
    semDados: "Go to the predictions site to see this round's games.",
    irParaPalpites: "Go to predictions →",
    jogosDaRodada: "Games this round",
    encerrado: "full time",
    modos: {
      gratis: {
        nome: "Palpito Free",
        unidadeExato: "pts for the exact score",
        vencedor: (n: number) => `${n} pt for the winner only`,
        texto: "It costs nothing. Points count toward the round and season rankings.",
      },
      pimentinhas: {
        nome: "Palpito Pimentinhas",
        vencedor: (n: number) => `${n}× for the winner only`,
        texto: "You put Pimentinhas (the community points) on your prediction. Get it wrong and you lose them.",
      },
      chz: {
        nome: "Palpito CHZ/Fan Token",
        vencedor: (n: number) => `${n}× for the winner only`,
        semMult: "multiplier in the dashboard",
        texto: (rede: string | null) => `Site only: bet CHZ from your verified wallet${rede ? `, on ${rede}` : ""}. Deposits, balance and withdrawals live in the CHZ account.`,
      },
      unidadeMult: "for the exact score",
    },
    modosSub: "There's one score and it counts for all three modes. What changes is what you put on the line.",
    modosTitulo: "Three ways to predict",
    rodadaAberta: "Open games accept predictions until kickoff.",
    rodadaEncerrada: "Round closed. The next one opens on Discord.",
    rodadaTitulo: (n: number | null) => (n !== null ? `Round ${n}` : "Round"),
    abrirNoSite: "Open on the predictions site →",
    recursos: [
      { nome: "Round predictions", cmd: "/palpite", texto: "Buttons for the three modes on the round message, with each team's crest." },
      { nome: "Live quiz", cmd: "in chat", texto: "Questions in chat worth Pimentinhas for whoever gets them right." },
      { nome: "Points and shop", cmd: "/loja", texto: "The Pimentinhas you earn turn into prizes in the community shop." },
      { nome: "Events and bingo", cmd: "in chat", texto: "Joining community events earns Pimentinhas, and bingo runs with cards in chat." },
      { nome: "Ranking", cmd: "/ranking", texto: "Round and overall standings, also on the predictions site." },
      { nome: "Help and support", cmd: "/ajuda", texto: "A tutorial for everything inside Discord, plus tickets to talk to the staff." },
    ],
    discordSub: "Palpito is a bot on the community's server. The site is the showcase; the game happens there.",
    discordTitulo: "There's more on Discord",
    estatisticasTitulo: "Community stats",
    estatisticasTexto: "Most active members, top scorers, who shows up to events most and how the server uses the bot.",
    verRankings: "See the rankings",
    cartoes: [
      { href: "/rodada", titulo: "Live round", texto: "The score of every game, what the community predicted and who leads the round." },
      { href: "/hall-da-fama", titulo: "Hall of fame", texto: "Champions of every season and the records nobody has beaten yet." },
      { href: "/agenda", titulo: "Schedule", texto: "Upcoming games and giveaways, with a button to add them to your phone's calendar." },
      { href: "/novidades", titulo: "What's new", texto: ATUALIZACOES[0].en ? `Latest update: ${ATUALIZACOES[0].en.titulo.toLowerCase()}.` : "Every update to the bot and the site, newest first." },
      { href: "/documentacao", titulo: "Docs", texto: "How everything works and every bot command, with search." },
    ],
    equipeTitulo: "Staff area",
    equipeTexto: "Live quiz panel and admin. Sign in with your staff username and password.",
    entrarPainel: "Open the panel →",
  },
};
type Textos = (typeof TEXTOS)["pt"];

/** Datas e horas: em português, os formatos de sempre (lib/publico); em inglês, os de formatos(). */
function datas(idioma: Idioma) {
  if (idioma === "pt") return { hora: horaPt, diaCurto: diaCurtoPt, diaLongo: diaLongoPt };
  const f = formatos(idioma);
  return {
    hora: (iso: string | null) => (iso ? f.hora(iso) : "--:--"),
    diaCurto: (iso: string | null) => (iso ? f.diaCurto(iso) : "TBD"),
    diaLongo: (iso: string | null) => (iso ? f.diaLongo(iso) : "Date TBD"),
  };
}
type Datas = ReturnType<typeof datas>;

export default async function HomePage() {
  const idioma = idiomaAtual();
  const t = TEXTOS[idioma];
  const convite = await carregarConvite();
  const d = datas(idioma);
  const dados = await carregarPublico();
  const proximo = dados?.partidas.find((p) => p.aberta) ?? null;

  return (
    <div className={`home relative z-10 min-h-screen bg-[#05110C] font-[family-name:var(--fonte-texto)] text-[#F2EFE6]`}>
      <Topo />
      <main>
        <Hero dados={dados} proximo={proximo} t={t} d={d} idioma={idioma} convite={convite} />
        {dados && dados.partidas.length > 0 && <Faixa jogos={dados.partidas} t={t} d={d} />}
        <Modos dados={dados} t={t} />
        <section id="como-funciona" className="border-t border-white/[0.08] py-24">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <Titulo sub={t.comoFuncionaSub}>{t.comoFunciona}</Titulo>
            <div className="mt-14">
              <Passos />
            </div>
          </div>
        </section>
        {dados && dados.partidas.length > 0 && <Rodada dados={dados} t={t} d={d} />}
        <Discord t={t} />
        <Equipe t={t} />
      </main>
      <Rodape />
    </div>
  );
}

/* ------------------------------------------------------------------ hero */
function Hero({ dados, proximo, t, d, idioma, convite }: { dados: Publico | null; proximo: JogoPublico | null; t: Textos; d: Datas; idioma: Idioma; convite: { url: string; servidores: number | null } | null }) {
  const num = (n: number) => (idioma === "pt" ? String(n) : formatos(idioma).numero(n));
  return (
    <section className="home-gramado relative overflow-hidden">
      <div aria-hidden="true" className="home-refletor pointer-events-none absolute inset-0" />
      <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-[-30%] h-[130%] w-px bg-white/[0.05]" />
      <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 h-[34rem] w-[34rem] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/[0.05]" />

      <div className="relative mx-auto grid max-w-6xl items-center gap-14 px-5 pb-20 pt-16 sm:px-8 lg:grid-cols-[1.1fr_1fr] lg:pb-28 lg:pt-24">
        <div>
          <Led texto="PALPITO" acender className="w-full max-w-[34rem]" rotulo="Palpito" />
          <h1 className="mt-10 max-w-[16ch] font-[family-name:var(--fonte-titulo)] text-[clamp(2.4rem,5.6vw,4rem)] font-black leading-[0.95]">
            {t.heroTitulo}
          </h1>
          <p className="mt-5 max-w-[46ch] text-lg text-[#C0CAC3]">
            {t.heroTexto}
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a href="/palpites" className="rounded-md bg-[#F7B731] px-6 py-3 font-semibold text-[#05110C] shadow-[0_0_40px_-8px_rgba(247,183,49,0.6)] transition hover:bg-[#ffc94d]">
              {t.palpitarAgora}
            </a>
            {convite ? (
              <a href={convite.url} target="_blank" rel="noopener noreferrer" className="rounded-md bg-[#5865F2] px-6 py-3 font-semibold text-white transition hover:bg-[#4752c4]">
                {t.adicionar}
              </a>
            ) : null}
            <a href="#como-funciona" className="rounded-md px-6 py-3 font-semibold text-[#F2EFE6] ring-1 ring-white/15 transition hover:ring-white/35">
              {t.comoFunciona}
            </a>
          </div>
          <a href={SERVIDOR_OFICIAL} target="_blank" rel="noopener noreferrer" className="mt-4 inline-block text-sm font-semibold text-[#C0CAC3] underline decoration-white/20 underline-offset-4 transition hover:text-[#F2EFE6] hover:decoration-[#F7B731]">
            {t.servidorOficial}
          </a>
          {convite?.servidores && convite.servidores > 1 ? <p className="mt-4 text-sm text-[#8A9A90]">{t.servidores(convite.servidores)}</p> : null}
          {dados?.rodada && (
            <dl className="mt-12 grid grid-cols-2 gap-x-6 gap-y-5 sm:flex sm:flex-wrap sm:gap-x-10">
              <Numero valor={t.rodadaValor(dados.rodada.numero)} rotulo={t.rodadaRotulo} />
              <Numero valor={num(dados.partidas.length)} rotulo={t.jogos} />
              <Numero valor={num(dados.palpites)} rotulo={t.palpitesCravados} />
              <Numero valor={num(dados.palpiteiros)} rotulo={t.torcedores} />
            </dl>
          )}
        </div>

        <PlacarProximo proximo={proximo} dados={dados} t={t} d={d} />
      </div>
    </section>
  );
}

function Numero({ valor, rotulo }: { valor: string; rotulo: string }) {
  return (
    <div className="flex flex-col-reverse">
      <dt className="text-sm text-[#8A9A90]">{rotulo}</dt>
      <dd className="font-[family-name:var(--fonte-titulo)] text-4xl font-black leading-none tabular-nums">{valor}</dd>
    </div>
  );
}

function PlacarProximo({ proximo, dados, t, d }: { proximo: JogoPublico | null; dados: Publico | null; t: Textos; d: Datas }) {
  return (
    <div className="relative">
      <div aria-hidden="true" className="absolute -inset-6 rounded-[2rem] bg-[radial-gradient(closest-side,rgba(247,183,49,0.14),transparent)]" />
      <div className="home-pontos relative overflow-hidden rounded-2xl bg-black/60 shadow-[0_40px_80px_-30px_rgba(0,0,0,0.9)] ring-1 ring-white/10 backdrop-blur">
        {proximo ? (
          <>
            <div className="flex items-center justify-between gap-4 border-b border-white/[0.08] px-5 py-3.5">
              <div>
                <p className="text-sm text-[#F2EFE6]">{t.proximoJogo}</p>
                <p className="text-xs text-[#8A9A90]">
                  {d.diaLongo(proximo.dataIso)}, {d.hora(proximo.dataIso)}
                </p>
              </div>
              {proximo.dataIso && (
                <div className="text-right">
                  <Contagem iso={proximo.dataIso} className="h-5 w-auto" />
                  <p className="mt-1 text-[0.7rem] text-[#8A9A90]">{t.paraOApito}</p>
                </div>
              )}
            </div>
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-3 py-8 sm:gap-3 sm:px-5 sm:py-9">
              <TimeGrande nome={proximo.mandante} url={proximo.escudoMandante} />
              <Led texto="0X0" className="h-8 w-auto sm:h-14" rotulo={t.placarACravar} />
              <TimeGrande nome={proximo.visitante} url={proximo.escudoVisitante} />
            </div>
            <a href="/palpites" className="flex items-center justify-between border-t border-white/[0.08] px-5 py-4 text-sm font-semibold text-[#F7B731] transition hover:bg-white/[0.03]">
              {t.cravarEsseJogo}
              <span aria-hidden="true">→</span>
            </a>
          </>
        ) : (
          <div className="px-6 py-14 text-center">
            <Led texto="0X0" className="mx-auto h-14 w-auto" rotulo={t.placar} />
            <p className="mx-auto mt-6 max-w-[34ch] text-[#C0CAC3]">
              {dados ? t.nenhumJogo : t.semDados}
            </p>
            <a href="/palpites" className="mt-6 inline-block text-sm font-semibold text-[#F7B731]">
              {t.irParaPalpites}
            </a>
          </div>
        )}
      </div>
    </div>
  );
}

function TimeGrande({ nome, url }: { nome: string; url: string | null }) {
  return (
    <div className="flex min-w-0 flex-col items-center gap-3 text-center">
      <Escudo nome={nome} url={url} className="h-14 w-14 sm:h-20 sm:w-20" />
      <span className="w-full font-[family-name:var(--fonte-titulo)] text-[0.95rem] font-extrabold uppercase leading-none [overflow-wrap:anywhere] sm:text-xl">{nome}</span>
    </div>
  );
}

/* ------------------------------------------------------------------ faixa de jogos (letreiro) */
function Faixa({ jogos, t, d }: { jogos: JogoPublico[]; t: Textos; d: Datas }) {
  const itens = [...jogos, ...jogos];
  return (
    <div className="relative overflow-hidden border-y border-white/[0.08] bg-[#0A1C15] py-4" aria-label={t.jogosDaRodada}>
      <div className="home-faixa flex w-max gap-10">
        {itens.map((j, i) => (
          <div key={i} className="flex items-center gap-3 text-sm" aria-hidden={i >= jogos.length}>
            <Escudo nome={j.mandante} url={j.escudoMandante} className="h-6 w-6" />
            <span className="font-semibold">{j.mandante}</span>
            <span className="tabular-nums text-[#F7B731]">{j.placar ? `${j.placar.mandante} x ${j.placar.visitante}` : "x"}</span>
            <span className="font-semibold">{j.visitante}</span>
            <Escudo nome={j.visitante} url={j.escudoVisitante} className="h-6 w-6" />
            <span className="text-[#8A9A90]">{j.placar ? t.encerrado : `${d.diaCurto(j.dataIso)}, ${d.hora(j.dataIso)}`}</span>
          </div>
        ))}
      </div>
      <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-[#0A1C15] to-transparent" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 w-24 bg-gradient-to-l from-[#0A1C15] to-transparent" />
    </div>
  );
}

/* ------------------------------------------------------------------ modos */
function Titulo({ children, sub }: { children: React.ReactNode; sub?: string }) {
  return (
    <div className="max-w-[60ch]">
      <h2 className="font-[family-name:var(--fonte-titulo)] text-[clamp(2.2rem,4.5vw,3.25rem)] font-black leading-none">{children}</h2>
      {sub && <p className="mt-3 text-lg text-[#C0CAC3]">{sub}</p>}
    </div>
  );
}

function Modos({ dados, t }: { dados: Publico | null; t: Textos }) {
  const tm = t.modos;
  const r = dados?.regras;
  const c = dados?.chz;
  const modos = [
    {
      nome: tm.gratis.nome,
      cor: "#F2EFE6",
      exato: `${r?.pontosExato ?? 3}`,
      unidade: tm.gratis.unidadeExato,
      vencedor: tm.gratis.vencedor(r?.pontosVencedor ?? 1),
      texto: tm.gratis.texto,
    },
    {
      nome: tm.pimentinhas.nome,
      cor: "#FF7A2F",
      exato: `${r?.multExato ?? 3}×`,
      unidade: tm.unidadeMult,
      vencedor: tm.pimentinhas.vencedor(r?.multVencedor ?? 2),
      texto: tm.pimentinhas.texto,
    },
    {
      nome: tm.chz.nome,
      cor: "#E8384A",
      exato: c ? `${c.multExato}×` : "–",
      unidade: tm.unidadeMult,
      vencedor: c ? tm.chz.vencedor(c.multVencedor) : tm.chz.semMult,
      texto: tm.chz.texto(c ? c.rede : null),
    },
  ];
  return (
    <section id="modos" className="py-24">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <Titulo sub={t.modosSub}>{t.modosTitulo}</Titulo>
        <div className="mt-14 grid gap-px overflow-hidden rounded-2xl bg-white/[0.08] ring-1 ring-white/[0.08] md:grid-cols-3">
          {modos.map((m) => (
            <article key={m.nome} className="group relative bg-[#05110C] p-7 transition-colors hover:bg-[#0A1C15] sm:p-8">
              <span aria-hidden="true" className="absolute inset-x-0 top-0 h-[3px] origin-left scale-x-50 transition-transform duration-500 group-hover:scale-x-100" style={{ background: m.cor }} />
              <h3 className="font-semibold" style={{ color: m.cor }}>{m.nome}</h3>
              <p className="mt-6 flex items-baseline gap-2">
                <span className="font-[family-name:var(--fonte-titulo)] text-6xl font-black leading-none text-[#F7B731] [text-shadow:0_0_24px_rgba(247,183,49,0.35)]">{m.exato}</span>
                <span className="text-sm text-[#8A9A90]">{m.unidade}</span>
              </p>
              <p className="mt-2 text-sm text-[#C0CAC3]">{m.vencedor}</p>
              <p className="mt-6 text-[#C0CAC3]">{m.texto}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ rodada */
function Rodada({ dados, t, d }: { dados: Publico; t: Textos; d: Datas }) {
  return (
    <section id="rodada" className="border-t border-white/[0.08] bg-[#0A1C15]/60 py-24">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <Titulo sub={dados.rodada?.aberta ? t.rodadaAberta : t.rodadaEncerrada}>
            {t.rodadaTitulo(dados.rodada ? dados.rodada.numero : null)}
          </Titulo>
          <a href="/palpites" className="shrink-0 text-sm font-semibold text-[#F7B731] hover:underline">
            {t.abrirNoSite}
          </a>
        </div>
        <ul className="mt-12 grid gap-px overflow-hidden rounded-2xl bg-white/[0.08] ring-1 ring-white/[0.08] sm:grid-cols-2">
          {dados.partidas.map((j, i) => (
            <li key={i} className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 bg-[#05110C] px-3 py-4 transition-colors hover:bg-[#0E241B] sm:gap-3 sm:px-5">
              <div className="flex min-w-0 items-center justify-end gap-2.5 text-right">
                <span className="min-w-0 text-sm font-semibold leading-tight sm:truncate sm:text-base">{j.mandante}</span>
                <Escudo nome={j.mandante} url={j.escudoMandante} className="h-6 w-6 sm:h-7 sm:w-7" />
              </div>
              <div className="min-w-[4.25rem] text-center sm:min-w-[5.5rem]">
                {j.placar ? (
                  <span className="font-[family-name:var(--fonte-titulo)] text-2xl font-black tabular-nums text-[#F7B731]">
                    {j.placar.mandante} x {j.placar.visitante}
                  </span>
                ) : (
                  <span className="block text-sm leading-tight">
                    <span className="block font-semibold tabular-nums">{d.hora(j.dataIso)}</span>
                    <span className="text-xs text-[#8A9A90]">{d.diaCurto(j.dataIso)}</span>
                  </span>
                )}
              </div>
              <div className="flex min-w-0 items-center gap-2.5">
                <Escudo nome={j.visitante} url={j.escudoVisitante} className="h-6 w-6 sm:h-7 sm:w-7" />
                <span className="min-w-0 text-sm font-semibold leading-tight sm:truncate sm:text-base">{j.visitante}</span>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ discord */
function Discord({ t }: { t: Textos }) {
  return (
    <section id="discord" className="border-t border-white/[0.08] py-24">
      <div className="mx-auto grid max-w-6xl gap-14 px-5 sm:px-8 lg:grid-cols-[0.8fr_1.2fr]">
        <div>
          <Titulo sub={t.discordSub}>{t.discordTitulo}</Titulo>
        </div>
        <dl className="grid gap-x-10 gap-y-9 sm:grid-cols-2">
          {t.recursos.map((r) => (
            <div key={r.nome} className="border-t border-white/[0.1] pt-5">
              <dt className="flex items-center justify-between gap-3">
                <span className="font-[family-name:var(--fonte-titulo)] text-xl font-extrabold">{r.nome}</span>
                <code className="rounded bg-white/[0.06] px-2 py-0.5 text-xs text-[#F7B731]">{r.cmd}</code>
              </dt>
              <dd className="mt-2 text-[#C0CAC3]">{r.texto}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ equipe + rodapé */
function Equipe({ t }: { t: Textos }) {
  return (
    <section className="pb-24">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <a href="/estatisticas" className="group mb-4 flex flex-col gap-4 rounded-2xl bg-[#0A1C15] p-7 ring-1 ring-white/[0.08] transition hover:ring-[#F7B731]/50 sm:flex-row sm:items-center sm:justify-between sm:p-8">
          <div>
            <h2 className="font-[family-name:var(--fonte-titulo)] text-2xl font-black">{t.estatisticasTitulo}</h2>
            <p className="mt-1 text-[#C0CAC3]">{t.estatisticasTexto}</p>
          </div>
          <span className="shrink-0 rounded-md bg-[#F7B731] px-5 py-2.5 text-sm font-semibold text-[#05110C]">{t.verRankings}</span>
        </a>
        <div className="mb-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {t.cartoes.map((c) => (
            <a key={c.href} href={c.href} className="rounded-2xl bg-[#0A1C15] p-6 ring-1 ring-white/[0.08] transition hover:ring-[#F7B731]/50">
              <h2 className="font-[family-name:var(--fonte-titulo)] text-2xl font-black">{c.titulo}</h2>
              <p className="mt-1 text-sm text-[#C0CAC3]">{c.texto}</p>
            </a>
          ))}
        </div>
        <a href="/quiz" className="group flex flex-col gap-4 rounded-2xl bg-[#0A1C15] p-7 ring-1 ring-white/[0.08] transition hover:ring-white/20 sm:flex-row sm:items-center sm:justify-between sm:p-8">
          <div>
            <h2 className="font-[family-name:var(--fonte-titulo)] text-2xl font-black">{t.equipeTitulo}</h2>
            <p className="mt-1 text-[#C0CAC3]">{t.equipeTexto}</p>
          </div>
          <span className="shrink-0 rounded-md px-5 py-2.5 text-sm font-semibold ring-1 ring-white/15 transition group-hover:ring-white/35">{t.entrarPainel}</span>
        </a>
      </div>
    </section>
  );
}
