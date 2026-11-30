import type { Metadata } from "next";
import { Pagina, Abertura, Secao, ForaDoAr, Rosto, NomeMembro } from "@/components/comunidade/Base";
import { carregarDivisoes, carregarReis, type LinhaDivisao } from "@/lib/temporada";
import { Lista, Item, Contador } from "@/components/anim/Anim";
import { formatos, type Idioma } from "@/lib/i18n/idioma";
import { idiomaAtual } from "@/lib/i18n/servidor";

/* Divisões do mês: Séries A, B e C, com acesso e rebaixamento, e os últimos reis da rodada. */

export const dynamic = "force-dynamic";

const TEXTOS = {
  pt: {
    metaTitulo: "Divisões · Palpito",
    metaDescricao: "Séries A, B e C do mês no Palpito: os três primeiros sobem, os três últimos caem.",
    sobe: "sobe",
    cai: "cai",
    foraTitulo: "Divisões fora do ar",
    foraTexto: "O bot não respondeu agora. Tente de novo em alguns minutos.",
    titulo: "Divisões",
    sub: (mes: string) =>
      `Tabela de ${mes}. Contam os pontos de palpite dos jogos do mês. No fim do mês, os três primeiros de cada série sobem e os três últimos caem.`,
    pessoa: "pessoa",
    pessoas: "pessoas",
    premio: (pts: string) => ` · o campeão do mês ganha ${pts} pts`,
    exato: "exato",
    exatos: "exatos",
    vazia: "Ninguém nesta série ainda. Quem palpita pela primeira vez no mês entra na Série C.",
    reisTitulo: "Reis da rodada",
    reisSub: "Quem fez mais pontos de palpite em cada rodada. O rei ganha cargo e coroa até a rodada seguinte.",
    ptsRodada: (pts: string) => `${pts} pts na rodada`,
    noDiscord: "No Discord:",
    ouBotao: "ou o botão Divisões da Central do Palpito.",
  },
  en: {
    metaTitulo: "Divisions · Palpito",
    metaDescricao: "This month's Série A, B and C on Palpito: the top three go up, the bottom three go down.",
    sobe: "up",
    cai: "down",
    foraTitulo: "Divisions are offline",
    foraTexto: "The bot didn't respond just now. Try again in a few minutes.",
    titulo: "Divisions",
    sub: (mes: string) =>
      `${mes} table. Prediction points from this month's matches count. At the end of the month, the top three in each division go up and the bottom three go down.`,
    pessoa: "person",
    pessoas: "people",
    premio: (pts: string) => ` · the month's champion wins ${pts} pts`,
    exato: "exact score",
    exatos: "exact scores",
    vazia: "Nobody in this division yet. Anyone predicting for the first time this month joins Série C.",
    reisTitulo: "Round Kings",
    reisSub: "Who scored the most prediction points in each round. The king gets a role and a crown until the next round.",
    ptsRodada: (pts: string) => `${pts} pts in the round`,
    noDiscord: "On Discord:",
    ouBotao: "or the Divisions button in the Palpito hub.",
  },
};

export async function generateMetadata(): Promise<Metadata> {
  const t = TEXTOS[idiomaAtual()];
  return { title: t.metaTitulo, description: t.metaDescricao };
}

function Zona({ z, idioma }: { z: LinhaDivisao["zona"]; idioma: Idioma }) {
  const t = TEXTOS[idioma];
  if (z === "sobe")
    return (
      <span className="inline-flex w-4 shrink-0 items-center gap-1 text-xs font-semibold text-[#2ECC71] sm:w-14">
        <span aria-hidden="true">▲</span>
        <span className="sr-only sm:not-sr-only">{t.sobe}</span>
      </span>
    );
  if (z === "cai")
    return (
      <span className="inline-flex w-4 shrink-0 items-center gap-1 text-xs font-semibold text-[#E8735F] sm:w-14">
        <span aria-hidden="true">▼</span>
        <span className="sr-only sm:not-sr-only">{t.cai}</span>
      </span>
    );
  return <span className="inline-block w-4 shrink-0 sm:w-14" />;
}

export default async function DivisoesPage() {
  const idioma = idiomaAtual();
  const t = TEXTOS[idioma];
  const f = formatos(idioma);
  const [d, reis] = await Promise.all([carregarDivisoes(), carregarReis()]);
  if (!d) {
    return (
      <Pagina>
        <ForaDoAr titulo={t.foraTitulo} texto={t.foraTexto} />
      </Pagina>
    );
  }
  const mes = idioma === "en" ? f.mesLongo(d.mes) : d.nomeMes;
  return (
    <Pagina>
      <Abertura titulo={t.titulo} sub={t.sub(mes)} />

      {d.divisoes.map((div) => (
        <Secao
          key={div.divisao}
          titulo={div.nome}
          sub={`${f.numero(div.tabela.length)} ${div.tabela.length === 1 ? t.pessoa : t.pessoas}${div.premio ? t.premio(f.numero(div.premio)) : ""}.`}
        >
          {div.tabela.length ? (
            <Lista as="ol" className="overflow-hidden rounded-2xl bg-[#0A1C15] ring-1 ring-white/[0.08]">
              {div.tabela.map((l) => (
                <Item
                  key={l.posicao}
                  className={`flex items-center gap-3 border-t border-white/[0.06] px-4 py-3 first:border-t-0 sm:gap-4 sm:px-5 ${
                    l.zona === "sobe" ? "bg-[#2ECC71]/[0.05]" : l.zona === "cai" ? "bg-[#E8735F]/[0.05]" : ""
                  }`}
                >
                  <span className="w-7 text-right font-[family-name:var(--fonte-titulo)] text-xl font-black tabular-nums text-[#8A9A90]">{l.posicao}</span>
                  <Rosto p={l.pessoa} className="h-9 w-9 text-sm" />
                  <NomeMembro p={l.pessoa} className="min-w-0 flex-1 truncate font-semibold" />
                  <span className="hidden text-sm tabular-nums text-[#8A9A90] sm:inline">
                    {l.exatos ? f.pl(l.exatos, t.exato, t.exatos) : ""}
                  </span>
                  <span className="shrink-0 text-right font-semibold tabular-nums sm:w-20">
                    <Contador valor={l.pontos} /> {l.pontos === 1 ? "pt" : "pts"}
                  </span>
                  <Zona z={l.zona} idioma={idioma} />
                </Item>
              ))}
            </Lista>
          ) : (
            <p className="text-[#C0CAC3]">{t.vazia}</p>
          )}
        </Secao>
      ))}

      {reis?.reis.length ? (
        <Secao titulo={t.reisTitulo} sub={t.reisSub}>
          <Lista className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {reis.reis.map((r) => (
              <Item subindo key={r.numero} className="cartao-vivo flex items-center gap-4 rounded-2xl bg-[#0A1C15] p-5 ring-1 ring-white/[0.08]">
                <span className="font-[family-name:var(--fonte-titulo)] text-3xl font-black text-[#F7B731]">{f.rodadaCurta(r.numero)}</span>
                <div className="min-w-0 flex-1">
                  {r.pessoas.map((p, i) => (
                    <NomeMembro key={i} p={p} className="block truncate font-semibold" />
                  ))}
                  <span className="text-sm text-[#8A9A90]">{t.ptsRodada(f.numero(r.pontos))}</span>
                </div>
              </Item>
            ))}
          </Lista>
        </Secao>
      ) : null}

      <section className="mx-auto max-w-6xl px-5 pb-20 sm:px-8">
        <p className="text-sm text-[#8A9A90]">
          {t.noDiscord} <code className="text-[#F2EFE6]">/divisao</code> {t.ouBotao}
        </p>
      </section>
    </Pagina>
  );
}
