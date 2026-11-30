import type { Metadata } from "next";
import { Led } from "@/components/home/Led";
import { Topo, Rodape } from "@/components/home/Moldura";
import { Podios } from "@/components/estatisticas/Podios";
import { Barras, BarrasDeitadas } from "@/components/estatisticas/Barras";
import { carregarEstatisticas, dataCurta, mesCurto, numero, type Estatisticas } from "@/lib/estatisticas";

/* Estatísticas da comunidade: o "placar" do servidor. Dados do bot, atualizados a cada 5 minutos. */

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Estatísticas · Palpito",
  description: "Quem mais participa da comunidade: mais ativos, top pontos, eventos, palpites, quiz e uso do bot.",
};

export default async function EstatisticasPage() {
  const d = await carregarEstatisticas();
  return (
    <div className="home relative z-10 min-h-screen bg-[#05110C] font-[family-name:var(--fonte-texto)] text-[#F2EFE6]">
      <Topo />
      <main>
        {d ? (
          <>
            <Placar d={d} />
            <Numeros d={d} />
            <Secao id="rankings" titulo="Quem puxa a comunidade" sub="Os dez primeiros de cada ranking. Troque a aba para ver outro.">
              <Podios dados={d} />
            </Secao>
            <Ritmo d={d} />
            <UsoDoBot d={d} />
            <Nota d={d} />
          </>
        ) : (
          <SemDados />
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

/* ------------------------------------------------------------------ placar (hero) */
function Placar({ d }: { d: Estatisticas }) {
  const t = d.totais;
  const casas = [
    { valor: t.ativos30, rotulo: `pessoas ativas nos últimos ${d.diasAtivos} dias` },
    { valor: t.palpites, rotulo: `palpites em ${numero(t.rodadas)} rodadas` },
    { valor: t.eventos, rotulo: `eventos, com ${numero(t.participacoes)} participações` },
  ];
  return (
    <section className="home-gramado relative overflow-hidden">
      <div aria-hidden="true" className="home-refletor pointer-events-none absolute inset-0" />
      <div className="relative mx-auto max-w-6xl px-5 pb-16 pt-14 sm:px-8 sm:pt-20">
        <h1 className="font-[family-name:var(--fonte-titulo)] text-5xl font-black leading-[0.95] sm:text-7xl">A comunidade em números</h1>
        <p className="mt-4 max-w-xl text-lg text-[#C0CAC3]">
          Quem mais aparece, quem mais pontua e como o servidor usa o Palpito.
          {d.temporada ? ` Temporada ${d.temporada.numero} até ${dataCurta(d.temporada.fim)}.` : ""}
        </p>

        <div className="mt-12 grid overflow-hidden rounded-2xl bg-black/50 ring-1 ring-white/[0.1] sm:grid-cols-3">
          {casas.map((c, i) => (
            <div key={i} className={`px-6 py-7 sm:px-7 ${i > 0 ? "border-t border-white/[0.08] sm:border-l sm:border-t-0" : ""}`}>
              <Led
                texto={String(c.valor)}
                acender={i === 0}
                cor={i === 0 ? "#F7B731" : "#F2EFE6"}
                rotulo={numero(c.valor)}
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
function Numeros({ d }: { d: Estatisticas }) {
  const t = d.totais;
  const itens = [
    { n: t.palpiteiros, r: "pessoas já palpitaram" },
    { n: t.pessoasEmEventos, r: "pessoas foram a eventos" },
    { n: t.mensagensEmEventos, r: "mensagens trocadas em eventos" },
    { n: t.quizzesJogados, r: `quizzes jogados (${numero(t.perguntas)} perguntas no banco)` },
    { n: t.fichasBingo, r: `fichas de bingo em ${numero(t.bingos)} sorteios` },
    { n: t.pontosEmJogo, r: `pontos em jogo entre ${numero(t.membrosComPontos)} membros` },
    { n: t.carteiras, r: "carteiras conectadas" },
    { n: t.usos30, r: `usos do bot em ${d.diasAtivos} dias` },
  ];
  return (
    <section className="border-t border-white/[0.08]">
      <dl className="mx-auto grid max-w-6xl grid-cols-2 gap-x-6 gap-y-8 px-5 py-12 sm:px-8 md:grid-cols-4">
        {itens.map((i) => (
          <div key={i.r}>
            <dt className="sr-only">{i.r}</dt>
            <dd className="font-[family-name:var(--fonte-titulo)] text-3xl font-black tabular-nums sm:text-4xl">{numero(i.n)}</dd>
            <dd className="mt-1 text-sm text-[#8A9A90]">{i.r}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/* ------------------------------------------------------------------ ritmo mensal */
function Ritmo({ d }: { d: Estatisticas }) {
  return (
    <Secao titulo="Ritmo dos últimos meses" sub="Mês a mês, desde que o bot começou a guardar cada atividade.">
      <div className="grid gap-6 md:grid-cols-2">
        <Cartao titulo="Pessoas ativas por mês" valor={d.mensal.at(-1)?.ativos ?? 0} sufixo="este mês">
          <Barras
            rotuloA11y="Pessoas ativas por mês"
            unidade={["pessoa", "pessoas"]}
            destacarUltimo
            pontos={d.mensal.map((m) => ({ rotulo: mesCurto(m.mes), valor: m.ativos }))}
          />
        </Cartao>
        <Cartao titulo="Palpites por mês" valor={d.mensal.at(-1)?.palpites ?? 0} sufixo="este mês">
          <Barras
            rotuloA11y="Palpites por mês"
            unidade={["palpite", "palpites"]}
            destacarUltimo
            pontos={d.mensal.map((m) => ({ rotulo: mesCurto(m.mes), valor: m.palpites }))}
          />
        </Cartao>
        <Cartao titulo="Participações em eventos por mês" valor={d.mensal.at(-1)?.participacoes ?? 0} sufixo="este mês">
          <Barras
            rotuloA11y="Participações em eventos por mês"
            unidade={["participação", "participações"]}
            destacarUltimo
            pontos={d.mensal.map((m) => ({ rotulo: mesCurto(m.mes), valor: m.participacoes, dica: `${mesCurto(m.mes)} (${m.eventos} eventos)` }))}
          />
        </Cartao>
        <Cartao titulo="Eventos realizados por mês" valor={d.mensal.at(-1)?.eventos ?? 0} sufixo="este mês">
          <Barras
            rotuloA11y="Eventos realizados por mês"
            unidade={["evento", "eventos"]}
            destacarUltimo
            pontos={d.mensal.map((m) => ({ rotulo: mesCurto(m.mes), valor: m.eventos }))}
          />
        </Cartao>
      </div>
    </Secao>
  );
}

function Cartao({ titulo, valor, sufixo, children }: { titulo: string; valor?: number; sufixo?: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl bg-[#0A1C15] p-6 ring-1 ring-white/[0.08]">
      <div className="mb-6 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 className="font-semibold">{titulo}</h3>
        {valor !== undefined ? (
          <p className="text-sm text-[#8A9A90]">
            <span className="font-[family-name:var(--fonte-titulo)] text-2xl font-black text-[#F7B731]">{numero(valor)}</span> {sufixo}
          </p>
        ) : null}
      </div>
      {children}
    </div>
  );
}

/* ------------------------------------------------------------------ uso do bot */
function UsoDoBot({ d }: { d: Estatisticas }) {
  const t = d.totais;
  if (t.usos === 0) {
    return (
      <Secao titulo="Uso do bot" sub="O Palpito começou a contar os comandos agora. Assim que a comunidade usar o bot, os números aparecem aqui.">
        <div />
      </Secao>
    );
  }
  const horaPico = d.porHora.indexOf(Math.max(...d.porHora));
  return (
    <Secao
      titulo="Uso do bot"
      sub={`Comandos, botões e formulários usados no Discord. Contando desde ${t.usoDesde ? dataCurta(t.usoDesde) : "agora"}.`}
    >
      <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr] lg:items-start">
        <Cartao titulo={`Comandos mais usados em ${d.diasAtivos} dias`}>
          {d.comandos.length ? (
            <BarrasDeitadas itens={d.comandos.map((c) => ({ nome: c.nome, valor: c.usos }))} />
          ) : (
            <p className="text-sm text-[#8A9A90]">Nenhum comando usado no período.</p>
          )}
        </Cartao>
        <div className="grid gap-6">
          <Cartao titulo="Últimos 14 dias" valor={d.ultimosDias.at(-1)?.usos ?? 0} sufixo="hoje">
            <Barras
              altura={140}
              rotuloA11y="Usos do bot por dia nos últimos 14 dias"
              unidade={["uso", "usos"]}
              destacarUltimo
              pontos={d.ultimosDias.map((x) => ({ rotulo: x.dia.slice(8, 10), valor: x.usos, dica: dataCurta(x.dia) }))}
            />
          </Cartao>
          <Cartao titulo="Hora do dia (Brasília)" valor={horaPico} sufixo="h é o pico">
            <Barras
              altura={110}
              rotuloA11y="Usos do bot por hora do dia"
              unidade={["uso", "usos"]}
              pontos={d.porHora.map((n, h) => ({ rotulo: `${h}h`, valor: n, dica: `${h}h às ${h + 1}h` }))}
            />
          </Cartao>
        </div>
      </div>
    </Secao>
  );
}

/* ------------------------------------------------------------------ rodapé da página */
function Nota({ d }: { d: Estatisticas }) {
  const hora = new Date(d.geradoEm).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });
  return (
    <section className="mx-auto max-w-6xl px-5 pb-20 sm:px-8">
      <div className="flex flex-col gap-4 rounded-2xl bg-[#0A1C15] p-7 ring-1 ring-white/[0.08] sm:flex-row sm:items-center sm:justify-between sm:p-8">
        <div>
          <h2 className="font-[family-name:var(--fonte-titulo)] text-2xl font-black">Quer subir nesses rankings?</h2>
          <p className="mt-1 text-[#C0CAC3]">
            Palpite na rodada, apareça nos eventos e jogue o quiz. No Discord, <code className="text-[#F2EFE6]">/perfil</code> mostra seus números e conquistas, e <code className="text-[#F2EFE6]">/preferencias perfil-no-site:True</code> cria sua página aqui.
          </p>
          <p className="mt-3 text-xs text-[#8A9A90]">Atualizado às {hora}. Mostramos só o nome e o avatar do Discord.</p>
        </div>
        <a href="/palpites" className="shrink-0 rounded-md bg-[#F7B731] px-5 py-2.5 text-center text-sm font-semibold text-[#05110C] transition hover:bg-[#ffc94d]">
          Palpitar na rodada
        </a>
      </div>
    </section>
  );
}

function SemDados() {
  return (
    <section className="mx-auto max-w-2xl px-5 py-32 text-center sm:px-8">
      <h1 className="font-[family-name:var(--fonte-titulo)] text-5xl font-black">Estatísticas fora do ar</h1>
      <p className="mt-4 text-[#C0CAC3]">O bot não respondeu agora. Tente de novo em alguns minutos; enquanto isso, a rodada continua aberta.</p>
      <a href="/palpites" className="mt-8 inline-block rounded-md bg-[#F7B731] px-5 py-2.5 text-sm font-semibold text-[#05110C] transition hover:bg-[#ffc94d]">
        Ir para os palpites
      </a>
    </section>
  );
}
