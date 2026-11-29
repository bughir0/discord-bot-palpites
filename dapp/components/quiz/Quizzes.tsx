"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { quizApi } from "@/lib/quiz-api";
import { formatQuizTime } from "@/lib/quiz/formatQuizTime";
import { FormPergunta } from "./FormPergunta";
import { QuizEditor, type Quiz } from "./QuizEditor";
import { SmartTimePicker } from "./SmartTimePicker";

type Avisar = (m: { type: "success" | "error"; text: string }) => void;

export const comandoQuiz = (id: string) => `/quiz start quiz_id:${id}`;

export function duracao(q: Quiz) {
  const s = (q.perguntas ?? []).reduce((acc, p) => acc + Number(p.tempo ?? q.tempoPadrao ?? 20), 0);
  if (s === 0) return "0 min";
  const m = Math.floor(s / 60);
  const r = s % 60;
  return m > 0 ? `${m} min${r ? ` ${r}s` : ""}` : `${r}s`;
}

async function copiar(texto: string, avisar: Avisar) {
  try {
    await navigator.clipboard.writeText(texto);
    avisar({ type: "success", text: "Comando copiado. Cole no canal do Discord." });
  } catch {
    avisar({ type: "error", text: `Não deu para copiar. Comando: ${texto}` });
  }
}

/* ======================================================================== lista */
export function Biblioteca({
  quizzes,
  loading,
  setLoading,
  avisar,
  onCriado,
  onAbrir,
}: {
  quizzes: Quiz[];
  loading: boolean;
  setLoading: (v: boolean) => void;
  avisar: Avisar;
  onCriado: (q: Quiz) => void;
  onAbrir: (id: string) => void;
}) {
  const [criando, setCriando] = useState(quizzes.length === 0);
  const [busca, setBusca] = useState("");
  const lista = useMemo(() => {
    const b = busca.trim().toLowerCase();
    return b ? quizzes.filter((q) => q.titulo.toLowerCase().includes(b) || (q.descricao ?? "").toLowerCase().includes(b)) : quizzes;
  }, [quizzes, busca]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-4xl font-black">Seus quizzes</h2>
          <p className="mt-1 text-zinc-400">
            {quizzes.length === 0
              ? "Crie o primeiro e adicione as perguntas. O bot usa os mesmos dados no Discord."
              : `${quizzes.length} ${quizzes.length === 1 ? "quiz" : "quizzes"}, ${quizzes.reduce((n, q) => n + (q.perguntas?.length ?? 0), 0)} perguntas no total.`}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {quizzes.length > 5 ? (
            <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar quiz…" className="campo-texto w-48" aria-label="Buscar quiz" />
          ) : null}
          {!criando ? (
            <button type="button" className="btn-primary px-4 py-2.5 text-sm" onClick={() => setCriando(true)}>
              + Novo quiz
            </button>
          ) : null}
        </div>
      </div>

      {criando ? (
        <NovoQuiz
          loading={loading}
          setLoading={setLoading}
          avisar={avisar}
          podeCancelar={quizzes.length > 0}
          onCancelar={() => setCriando(false)}
          onCriado={(q) => {
            setCriando(false);
            onCriado(q);
          }}
        />
      ) : null}

      {quizzes.length === 0 ? (
        <ol className="grid gap-4 sm:grid-cols-3">
          {[
            ["Dê um nome", "Ex.: Trívia de sexta. Tempo e pontos dá para ajustar depois."],
            ["Adicione perguntas", "Escreva uma por vez, cole várias de um texto ou peça para a IA sugerir."],
            ["Rode no Discord", "Copie o comando do quiz e cole no canal. O bot cuida do resto."],
          ].map(([t, d], i) => (
            <li key={t} className="rounded-xl bg-campo-900/60 p-5 ring-1 ring-white/[0.08]">
              <span className="font-titulo text-3xl font-black text-placar">{i + 1}</span>
              <h3 className="mt-2 text-xl font-extrabold">{t}</h3>
              <p className="mt-1 text-sm text-zinc-400">{d}</p>
            </li>
          ))}
        </ol>
      ) : lista.length === 0 ? (
        <p className="text-zinc-400">Nenhum quiz com esse nome.</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {lista.map((q) => (
            <li key={q.id}>
              <article className="group flex h-full flex-col rounded-xl bg-campo-900/70 p-5 ring-1 ring-white/[0.08] transition hover:bg-campo-900 hover:ring-placar/40">
                <button type="button" onClick={() => onAbrir(q.id)} className="flex-1 text-left">
                  <h3 className="text-2xl font-extrabold leading-tight group-hover:text-placar">{q.titulo}</h3>
                  <p className="mt-1 line-clamp-2 text-sm text-zinc-400">{q.descricao || "Sem descrição"}</p>
                  <dl className="mt-4 flex gap-5 text-sm">
                    <div>
                      <dt className="text-zinc-500">perguntas</dt>
                      <dd className="font-titulo text-2xl font-black">{q.perguntas?.length ?? 0}</dd>
                    </div>
                    <div>
                      <dt className="text-zinc-500">duração</dt>
                      <dd className="font-titulo text-2xl font-black">{duracao(q)}</dd>
                    </div>
                  </dl>
                </button>
                <div className="mt-4 flex items-center gap-2 border-t border-white/[0.06] pt-3">
                  <button type="button" onClick={() => onAbrir(q.id)} className="text-sm font-semibold text-placar hover:underline">
                    {(q.perguntas?.length ?? 0) === 0 ? "Adicionar perguntas" : "Abrir"}
                  </button>
                  <button
                    type="button"
                    onClick={() => void copiar(comandoQuiz(q.id), avisar)}
                    disabled={(q.perguntas?.length ?? 0) === 0}
                    className="ml-auto rounded-md px-2.5 py-1 text-xs text-zinc-300 ring-1 ring-white/10 transition hover:text-white hover:ring-white/25 disabled:opacity-40"
                    title="Copia o comando para iniciar no Discord"
                  >
                    Copiar comando
                  </button>
                </div>
              </article>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function NovoQuiz({
  loading,
  setLoading,
  avisar,
  podeCancelar,
  onCancelar,
  onCriado,
}: {
  loading: boolean;
  setLoading: (v: boolean) => void;
  avisar: Avisar;
  podeCancelar: boolean;
  onCancelar: () => void;
  onCriado: (q: Quiz) => void;
}) {
  const [titulo, setTitulo] = useState("");
  const [descricao, setDescricao] = useState("");
  const [tempo, setTempo] = useState(20);
  const [pontos, setPontos] = useState(1);
  const [mais, setMais] = useState(false);
  const campo = useRef<HTMLInputElement>(null);
  useEffect(() => campo.current?.focus(), []);

  const criar = async () => {
    if (!titulo.trim()) return avisar({ type: "error", text: "Dê um nome ao quiz." });
    try {
      setLoading(true);
      const data = await quizApi.createQuiz({ titulo: titulo.trim(), descricao: descricao.trim() || undefined, tempoPadrao: tempo, pontosPadrao: pontos });
      if (!data.quiz) throw new Error();
      avisar({ type: "success", text: `Quiz “${data.quiz.titulo}” criado. Agora adicione as perguntas.` });
      onCriado(data.quiz);
    } catch {
      avisar({ type: "error", text: "Não deu para criar o quiz. Tente de novo." });
    } finally {
      setLoading(false);
    }
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void criar();
      }}
      className="rounded-xl bg-campo-900/80 p-5 ring-1 ring-placar/30"
    >
      <h3 className="text-2xl font-extrabold">Novo quiz</h3>
      <div className="mt-4 flex flex-col gap-3 sm:flex-row">
        <input
          ref={campo}
          type="text"
          value={titulo}
          onChange={(e) => setTitulo(e.target.value)}
          placeholder="Nome do quiz, ex.: Trívia de sexta"
          className="campo-texto py-3 text-base"
          aria-label="Nome do quiz"
        />
        <button type="submit" className="btn-primary shrink-0 px-5 text-sm" disabled={loading}>
          {loading ? "Criando…" : "Criar e adicionar perguntas"}
        </button>
      </div>
      {mais ? (
        <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_8rem]">
          <label className="block sm:col-span-3">
            <span className="mb-1.5 block text-sm text-zinc-400">Descrição (opcional)</span>
            <input type="text" value={descricao} onChange={(e) => setDescricao(e.target.value)} className="campo-texto" />
          </label>
          <div className="sm:col-span-2">
            <SmartTimePicker variant="inline" label="Tempo por pergunta" value={tempo} onChange={setTempo} presets={[15, 20, 30, 45, 60]} />
          </div>
          <label className="block">
            <span className="mb-1.5 block text-sm text-zinc-400">Pontos</span>
            <input type="number" min={1} value={pontos} onChange={(e) => setPontos(Math.max(1, Number(e.target.value) || 1))} className="campo-texto" />
          </label>
        </div>
      ) : null}
      <div className="mt-3 flex items-center gap-4 text-sm">
        {!mais ? (
          <span className="text-zinc-400">
            {formatQuizTime(tempo)} e {pontos} {pontos === 1 ? "ponto" : "pontos"} por pergunta.{" "}
            <button type="button" onClick={() => setMais(true)} className="font-medium text-placar hover:underline">
              Mudar ou adicionar descrição
            </button>
          </span>
        ) : null}
        {podeCancelar ? (
          <button type="button" onClick={onCancelar} className="ml-auto text-zinc-400 hover:text-zinc-100">
            Cancelar
          </button>
        ) : null}
      </div>
    </form>
  );
}

/* ======================================================================== quiz aberto */
export function QuizDetalhe({
  quiz,
  loading,
  setLoading,
  avisar,
  onVoltar,
  onAtualizado,
  onExcluido,
}: {
  quiz: Quiz;
  loading: boolean;
  setLoading: (v: boolean) => void;
  avisar: Avisar;
  onVoltar: () => void;
  onAtualizado: (q: Quiz) => void;
  onExcluido: (id: string) => void;
}) {
  const [ajustes, setAjustes] = useState(false);
  const [editando, setEditando] = useState<string | null>(null);
  const [removendo, setRemovendo] = useState<string | null>(null);
  const [filtro, setFiltro] = useState("");
  const total = quiz.perguntas?.length ?? 0;
  const padraoTempo = quiz.tempoPadrao ?? 20;
  const padraoPontos = quiz.pontosPadrao ?? 1;

  const chamar = async (acao: () => Promise<{ ok?: boolean; quiz?: Quiz }>, ok: string, falha: string) => {
    try {
      setLoading(true);
      const data = await acao();
      if (!data.ok || !data.quiz) throw new Error();
      onAtualizado(data.quiz);
      avisar({ type: "success", text: ok });
      return true;
    } catch {
      avisar({ type: "error", text: falha });
      return false;
    } finally {
      setLoading(false);
    }
  };

  const perguntas = useMemo(() => {
    const f = filtro.trim().toLowerCase();
    const todas = (quiz.perguntas ?? []).map((p, i) => ({ p, i }));
    return f ? todas.filter(({ p }) => p.enunciado.toLowerCase().includes(f) || p.alternativas.some((a) => a.toLowerCase().includes(f))) : todas;
  }, [quiz.perguntas, filtro]);

  return (
    <div className="space-y-6">
      <div>
        <button type="button" onClick={onVoltar} className="text-sm text-zinc-400 hover:text-zinc-100">
          ← Todos os quizzes
        </button>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <h2 className="break-words text-4xl font-black leading-none sm:text-5xl">{quiz.titulo}</h2>
            <p className="mt-2 text-zinc-400">
              {total} {total === 1 ? "pergunta" : "perguntas"}, cerca de {duracao(quiz)}. Padrão: {formatQuizTime(padraoTempo)} e {padraoPontos} {padraoPontos === 1 ? "ponto" : "pontos"} por pergunta.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-secondary px-3.5 py-2 text-sm" onClick={() => setAjustes((x) => !x)} aria-expanded={ajustes}>
              Ajustes do quiz
            </button>
            <button
              type="button"
              className="rounded-md px-3.5 py-2 text-sm text-red-300 ring-1 ring-red-500/30 transition hover:bg-red-950/40"
              onClick={async () => {
                if (!confirm(`Excluir o quiz “${quiz.titulo}” e as ${total} perguntas? Não dá para desfazer.`)) return;
                try {
                  setLoading(true);
                  const r = await quizApi.deleteQuiz(quiz.id);
                  if (!r.ok) throw new Error();
                  avisar({ type: "success", text: "Quiz excluído." });
                  onExcluido(quiz.id);
                } catch {
                  avisar({ type: "error", text: "Não deu para excluir o quiz." });
                } finally {
                  setLoading(false);
                }
              }}
              disabled={loading}
            >
              Excluir
            </button>
          </div>
        </div>
      </div>

      {ajustes ? <AjustesQuiz quiz={quiz} loading={loading} onSalvar={(b) => chamar(() => quizApi.patchQuiz(quiz.id, b), "Ajustes salvos.", "Não deu para salvar os ajustes.").then((ok) => ok && setAjustes(false))} /> : null}

      <RodarNoDiscord quiz={quiz} avisar={avisar} />

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_27rem]">
        <section className="order-2 lg:order-1">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-2xl font-extrabold">Perguntas</h3>
            {total > 6 ? (
              <input type="search" value={filtro} onChange={(e) => setFiltro(e.target.value)} placeholder="Procurar pergunta…" className="campo-texto w-56" aria-label="Procurar pergunta" />
            ) : null}
          </div>
          {total === 0 ? (
            <p className="rounded-xl px-5 py-10 text-center text-zinc-400 ring-1 ring-inset ring-white/[0.08]">
              Ainda sem perguntas. Use o painel ao lado para escrever, colar ou gerar com IA.
            </p>
          ) : perguntas.length === 0 ? (
            <p className="text-zinc-400">Nenhuma pergunta com esse texto.</p>
          ) : (
            <ol className="space-y-3">
              {perguntas.map(({ p, i }) => (
                <li key={p.id} className="rounded-xl bg-campo-900/60 p-4 ring-1 ring-white/[0.08]">
                  {editando === p.id ? (
                    <FormPergunta
                      inicial={{
                        enunciado: p.enunciado,
                        alternativas: p.alternativas.length >= 2 ? [...p.alternativas] : [...p.alternativas, "", ""].slice(0, 2),
                        corretaIndex: p.corretaIndex,
                        tempo: p.tempo !== undefined && p.tempo !== padraoTempo ? p.tempo : undefined,
                        pontos: p.pontos !== undefined && p.pontos !== padraoPontos ? p.pontos : undefined,
                      }}
                      padraoTempo={padraoTempo}
                      padraoPontos={padraoPontos}
                      rotuloSalvar="Salvar pergunta"
                      ocupado={loading}
                      focar
                      onErro={(t) => avisar({ type: "error", text: t })}
                      onCancelar={() => setEditando(null)}
                      onSalvar={async (r) => {
                        const ok = await chamar(
                          () => quizApi.updateQuestion(quiz.id, p.id, { ...r, tempo: r.tempo ?? padraoTempo, pontos: r.pontos ?? padraoPontos }),
                          `Pergunta ${i + 1} salva.`,
                          "Não deu para salvar a pergunta.",
                        );
                        if (ok) setEditando(null);
                        return ok;
                      }}
                    />
                  ) : (
                    <>
                      <div className="flex items-start gap-3">
                        <span className="font-titulo text-2xl font-black leading-none text-placar">{i + 1}</span>
                        <p className="min-w-0 flex-1 font-medium">{p.enunciado}</p>
                      </div>
                      <ul className="mt-3 grid gap-1.5 pl-9 sm:grid-cols-2">
                        {p.alternativas.map((a, j) => (
                          <li
                            key={j}
                            className={`flex items-center gap-2 rounded-md px-2.5 py-1.5 text-sm ${j === p.corretaIndex ? "bg-ok/10 text-ok ring-1 ring-ok/30" : "text-zinc-300"}`}
                          >
                            <span className="font-bold">{j === p.corretaIndex ? "✓" : String.fromCharCode(65 + j)}</span>
                            <span className="min-w-0 break-words">{a}</span>
                          </li>
                        ))}
                      </ul>
                      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 pl-9 text-sm">
                        <span className="text-zinc-500">
                          {formatQuizTime(p.tempo ?? padraoTempo)}, {p.pontos ?? padraoPontos} pt
                        </span>
                        <button type="button" className="font-medium text-placar hover:underline" onClick={() => setEditando(p.id)} disabled={loading}>
                          Editar
                        </button>
                        <button
                          type="button"
                          className="text-zinc-400 hover:text-zinc-100"
                          disabled={loading}
                          onClick={() =>
                            void chamar(
                              () => quizApi.addQuestion(quiz.id, { enunciado: p.enunciado, alternativas: p.alternativas, corretaIndex: p.corretaIndex, tempo: p.tempo, pontos: p.pontos }),
                              "Pergunta duplicada no fim da lista.",
                              "Não deu para duplicar.",
                            )
                          }
                        >
                          Duplicar
                        </button>
                        {removendo === p.id ? (
                          <span className="flex items-center gap-2">
                            <button
                              type="button"
                              className="font-medium text-red-300 hover:underline"
                              disabled={loading}
                              onClick={() => {
                                setRemovendo(null);
                                void chamar(() => quizApi.deleteQuestion(quiz.id, p.id), "Pergunta removida.", "Não deu para remover.");
                              }}
                            >
                              Confirmar remoção
                            </button>
                            <button type="button" className="text-zinc-500 hover:text-zinc-200" onClick={() => setRemovendo(null)}>
                              não
                            </button>
                          </span>
                        ) : (
                          <button type="button" className="text-zinc-400 hover:text-red-300" onClick={() => setRemovendo(p.id)} disabled={loading}>
                            Remover
                          </button>
                        )}
                      </div>
                    </>
                  )}
                </li>
              ))}
            </ol>
          )}
        </section>

        <div className="order-1 lg:order-2">
          <QuizEditor quiz={quiz} loading={loading} onLoading={setLoading} onNotify={avisar} onQuizUpdated={onAtualizado} />
        </div>
      </div>
    </div>
  );
}

function AjustesQuiz({
  quiz,
  loading,
  onSalvar,
}: {
  quiz: Quiz;
  loading: boolean;
  onSalvar: (b: { titulo: string; descricao: string; tempoPadrao: number; pontosPadrao: number }) => void;
}) {
  const [f, setF] = useState({ titulo: quiz.titulo, descricao: quiz.descricao ?? "", tempoPadrao: quiz.tempoPadrao ?? 20, pontosPadrao: quiz.pontosPadrao ?? 1 });
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!f.titulo.trim()) return;
        onSalvar({ ...f, titulo: f.titulo.trim() });
      }}
      className="grid gap-4 rounded-xl bg-campo-900/80 p-5 ring-1 ring-white/[0.08] sm:grid-cols-2"
    >
      <label className="block">
        <span className="mb-1.5 block text-sm text-zinc-400">Nome</span>
        <input type="text" value={f.titulo} onChange={(e) => setF((x) => ({ ...x, titulo: e.target.value }))} className="campo-texto" />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-sm text-zinc-400">Descrição</span>
        <input type="text" value={f.descricao} onChange={(e) => setF((x) => ({ ...x, descricao: e.target.value }))} className="campo-texto" placeholder="Opcional" />
      </label>
      <SmartTimePicker variant="inline" label="Tempo padrão por pergunta" value={f.tempoPadrao} onChange={(tempoPadrao) => setF((x) => ({ ...x, tempoPadrao }))} presets={[15, 20, 30, 45, 60]} hint="Vale para as perguntas novas." />
      <label className="block">
        <span className="mb-1.5 block text-sm text-zinc-400">Pontos padrão por pergunta</span>
        <input type="number" min={1} value={f.pontosPadrao} onChange={(e) => setF((x) => ({ ...x, pontosPadrao: Math.max(1, Number(e.target.value) || 1) }))} className="campo-texto" />
      </label>
      <div className="sm:col-span-2">
        <button type="submit" className="btn-primary px-4 py-2.5 text-sm" disabled={loading}>
          {loading ? "Salvando…" : "Salvar ajustes"}
        </button>
      </div>
    </form>
  );
}

function RodarNoDiscord({ quiz, avisar }: { quiz: Quiz; avisar: Avisar }) {
  const total = quiz.perguntas?.length ?? 0;
  const cmd = comandoQuiz(quiz.id);
  return (
    <div className="flex flex-col gap-3 rounded-xl bg-black/30 p-4 ring-1 ring-white/[0.08] sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">Para rodar no Discord, cole no canal:</p>
        <code className="mt-1 block truncate font-mono text-sm text-placar" title={cmd}>
          {cmd}
        </code>
        {total === 0 ? <p className="mt-1 text-xs text-zinc-500">Adicione pelo menos uma pergunta antes.</p> : null}
      </div>
      <button type="button" className="btn-secondary shrink-0 px-4 py-2 text-sm" onClick={() => void copiar(cmd, avisar)} disabled={total === 0}>
        Copiar comando
      </button>
    </div>
  );
}
