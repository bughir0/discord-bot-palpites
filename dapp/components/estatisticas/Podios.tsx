"use client";

import { useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import type { Estatisticas, Pessoa } from "@/lib/estatisticas";
import { useIdioma } from "@/components/i18n/IdiomaProvider";
import { formatos, type Idioma } from "@/lib/i18n/idioma";

type Linha = Pessoa & { valor: string; detalhe?: string };
type Aba = { id: string; rotulo: string; explica: string; linhas: Linha[] };

const TEXTOS = {
  pt: {
    ativos: "Mais ativos",
    ativosExplica: (dias: number) => `Dias com alguma atividade nos últimos ${dias} dias: palpite, evento, quiz, bingo ou comando do bot.`,
    dia: ["dia", "dias"],
    acao: ["ação", "ações"],
    pontos: "Top pontos",
    pontosTemporada: (n: number) => `Saldo de pontos na temporada ${n}.`,
    pontosGeral: "Saldo atual de pontos da comunidade.",
    eventos: "Eventos",
    eventosExplica: "Quem esteve em mais eventos da comunidade, desde o primeiro.",
    evento: ["evento", "eventos"],
    mensagem: ["mensagem", "mensagens"],
    palpites: "Palpiteiros",
    palpitesExplica: "Pontos somados nos palpites de todas as rodadas.",
    exato: ["placar exato", "placares exatos"],
    palpite: ["palpite", "palpites"],
    exatosEm: (exatos: string, palpites: string) => `${exatos} em ${palpites}`,
    quiz: "Quiz",
    quizExplica: "Vezes no pódio (top 3) dos quizzes ao vivo.",
    podio: ["pódio", "pódios"],
    ptsGanhos: (pts: string) => `${pts} pts ganhos`,
    rankings: "Rankings",
    vazio: "Ninguém entrou neste ranking ainda.",
    podioDe: (aba: string) => `Pódio: ${aba}`,
    lugar: (n: number) => `${n}º lugar`,
  },
  en: {
    ativos: "Most active",
    ativosExplica: (dias: number) => `Days with any activity in the last ${dias} days: a prediction, event, quiz, bingo or bot command.`,
    dia: ["day", "days"],
    acao: ["action", "actions"],
    pontos: "Top points",
    pontosTemporada: (n: number) => `Points balance in season ${n}.`,
    pontosGeral: "Current points balance across the community.",
    eventos: "Events",
    eventosExplica: "Who has been to the most community events, since the very first one.",
    evento: ["event", "events"],
    mensagem: ["message", "messages"],
    palpites: "Predictors",
    palpitesExplica: "Points added up from predictions across every round.",
    exato: ["exact score", "exact scores"],
    palpite: ["prediction", "predictions"],
    exatosEm: (exatos: string, palpites: string) => `${exatos} in ${palpites}`,
    quiz: "Quiz",
    quizExplica: "Times on the podium (top 3) in live quizzes.",
    podio: ["podium", "podiums"],
    ptsGanhos: (pts: string) => `${pts} pts earned`,
    rankings: "Rankings",
    vazio: "Nobody has made it into this ranking yet.",
    podioDe: (aba: string) => `Podium: ${aba}`,
    lugar: (n: number) => `${formatos("en").posicao(n)} place`,
  },
};

function abas(d: Estatisticas, idioma: Idioma): Aba[] {
  const t = TEXTOS[idioma];
  const { numero } = formatos(idioma);
  const pl = (n: number, [um, varios]: string[]) => `${numero(n)} ${n === 1 ? um : varios}`;
  return [
    {
      id: "ativos",
      rotulo: t.ativos,
      explica: t.ativosExplica(d.diasAtivos),
      linhas: d.maisAtivos.map((p) => ({ ...p, valor: pl(p.dias, t.dia), detalhe: pl(p.acoes, t.acao) })),
    },
    {
      id: "pontos",
      rotulo: t.pontos,
      explica: d.temporada ? t.pontosTemporada(d.temporada.numero) : t.pontosGeral,
      linhas: d.topPontos.map((p) => ({ ...p, valor: `${numero(p.pontos)} pts` })),
    },
    {
      id: "eventos",
      rotulo: t.eventos,
      explica: t.eventosExplica,
      linhas: d.topEventos.map((p) => ({ ...p, valor: pl(p.eventos, t.evento), detalhe: pl(p.mensagens, t.mensagem) })),
    },
    {
      id: "palpites",
      rotulo: t.palpites,
      explica: t.palpitesExplica,
      linhas: d.topPalpites.map((p) => ({ ...p, valor: `${numero(p.pontos)} pts`, detalhe: t.exatosEm(pl(p.exatos, t.exato), pl(p.palpites, t.palpite)) })),
    },
    {
      id: "quiz",
      rotulo: t.quiz,
      explica: t.quizExplica,
      linhas: d.topQuiz.map((p) => ({ ...p, valor: pl(p.podios, t.podio), detalhe: t.ptsGanhos(numero(p.pontos)) })),
    },
  ];
}

function Avatar({ p, tamanho }: { p: Pessoa; tamanho: string }) {
  if (p.avatar) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={p.avatar} alt="" loading="lazy" className={`${tamanho} shrink-0 rounded-full bg-[#122C21] object-cover`} />;
  }
  return (
    <span aria-hidden="true" className={`${tamanho} grid shrink-0 place-items-center rounded-full bg-[#122C21] font-semibold text-[#C0CAC3]`}>
      {p.nome.slice(0, 1).toUpperCase()}
    </span>
  );
}

/* Ordem visual do pódio: 2º, 1º, 3º. */
const ORDEM = [1, 0, 2];
const ALTURA = ["h-28", "h-20", "h-14"];

export function Podios({ dados }: { dados: Estatisticas }) {
  const idioma = useIdioma();
  const t = TEXTOS[idioma];
  const lista = abas(dados, idioma);
  const [ativa, setAtiva] = useState(lista[0].id);
  const reduzir = useReducedMotion();
  const aba = lista.find((a) => a.id === ativa) ?? lista[0];
  const topo = aba.linhas.slice(0, 3);
  const resto = aba.linhas.slice(3);

  return (
    <div>
      <div role="tablist" aria-label={t.rankings} className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:mx-0 sm:px-0">
        {lista.map((a) => (
          <button
            key={a.id}
            role="tab"
            id={`aba-${a.id}`}
            aria-selected={a.id === ativa}
            aria-controls="painel-ranking"
            onClick={() => setAtiva(a.id)}
            className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition ${
              a.id === ativa ? "bg-[#F7B731] text-[#05110C]" : "text-[#C0CAC3] ring-1 ring-white/[0.12] hover:text-[#F2EFE6] hover:ring-white/30"
            }`}
          >
            {a.rotulo}
          </button>
        ))}
      </div>

      <div id="painel-ranking" role="tabpanel" aria-labelledby={`aba-${aba.id}`} className="mt-6">
        <p className="text-sm text-[#8A9A90]">{aba.explica}</p>
        {aba.linhas.length === 0 ? (
          <p className="mt-10 rounded-2xl bg-[#0A1C15] p-8 text-center text-[#C0CAC3] ring-1 ring-white/[0.08]">{t.vazio}</p>
        ) : (
          <AnimatePresence mode="wait">
            <motion.div
              key={aba.id}
              initial={reduzir ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduzir ? undefined : { opacity: 0, y: -6 }}
              transition={{ duration: 0.22 }}
              className="mt-8 grid gap-8 lg:grid-cols-[1.1fr_1fr] lg:items-end"
            >
              {/* Pódio */}
              <ol className="grid grid-cols-3 items-end gap-2 sm:gap-4" aria-label={t.podioDe(aba.rotulo)}>
                {ORDEM.map((i) => {
                  const p = topo[i];
                  if (!p) return <li key={i} aria-hidden="true" />;
                  return (
                    <li key={i} className="flex min-w-0 flex-col items-center text-center">
                      <Avatar p={p} tamanho={i === 0 ? "h-16 w-16 text-xl sm:h-20 sm:w-20" : "h-12 w-12 text-base sm:h-14 sm:w-14"} />
                      {p.slug ? (
                        <a href={`/membro/${p.slug}`} className="mt-2 w-full truncate text-sm font-semibold underline decoration-white/20 underline-offset-4 hover:decoration-[#F7B731] sm:text-base" title={p.nome}>{p.nome}</a>
                      ) : (
                        <span className="mt-2 w-full truncate text-sm font-semibold sm:text-base" title={p.nome}>{p.nome}</span>
                      )}
                      <span className="text-sm text-[#F7B731]">{p.valor}</span>
                      <span
                        className={`mt-3 flex w-full items-start justify-center rounded-t-lg pt-2 font-[family-name:var(--fonte-titulo)] text-3xl font-black ${ALTURA[i]} ${
                          i === 0 ? "bg-[#F7B731] text-[#05110C]" : "bg-[#122C21] text-[#C0CAC3]"
                        }`}
                      >
                        <span className="sr-only">{t.lugar(i + 1)}</span>
                        <span aria-hidden="true">{i + 1}</span>
                      </span>
                    </li>
                  );
                })}
              </ol>

              {/* 4º em diante */}
              <ol start={resto.length ? 4 : 1} className="divide-y divide-white/[0.06] rounded-2xl bg-[#0A1C15] ring-1 ring-white/[0.08]">
                {(resto.length ? resto : topo).map((p, k) => {
                  const pos = resto.length ? k + 4 : k + 1;
                  return (
                    <li key={`${pos}-${p.nome}`} className="flex items-center gap-3 px-4 py-3">
                      <span className="w-6 shrink-0 text-right text-sm tabular-nums text-[#8A9A90]">{pos}</span>
                      <Avatar p={p} tamanho="h-8 w-8 text-sm" />
                      <span className="min-w-0 flex-1">
                        {p.slug ? (
                          <a href={`/membro/${p.slug}`} className="block truncate font-medium underline decoration-white/20 underline-offset-4 hover:decoration-[#F7B731]">{p.nome}</a>
                        ) : (
                          <span className="block truncate font-medium">{p.nome}</span>
                        )}
                        {p.detalhe ? <span className="block truncate text-xs text-[#8A9A90]">{p.detalhe}</span> : null}
                      </span>
                      <span className="shrink-0 text-sm font-semibold tabular-nums">{p.valor}</span>
                    </li>
                  );
                })}
              </ol>
            </motion.div>
          </AnimatePresence>
        )}
      </div>
    </div>
  );
}
