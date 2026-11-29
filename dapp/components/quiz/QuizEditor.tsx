"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  defaultModelForProvider,
  DEFAULT_AI_PROVIDER,
  DEPRECATED_GEMINI_MODELS,
  DEPRECATED_OPENROUTER_MODELS,
  FREE_AI_PROVIDER_HINTS,
  generateQuestionsWithAI,
  SUGGESTED_MODELS,
  type AiLanguage,
  type AiProvider,
} from "@/lib/quiz/geminiQuiz";
import { parseBulkQuestions, type ParsedQuestionDraft } from "@/lib/quiz/parseBulkQuestions";
import { quizApi } from "@/lib/quiz-api";
import { Alternativas, FormPergunta, TempoPontos } from "./FormPergunta";

export type Quiz = {
  id: string;
  titulo: string;
  descricao?: string;
  tempoPadrao?: number;
  pontosPadrao?: number;
  perguntas: Array<{
    id: string;
    enunciado: string;
    alternativas: string[];
    corretaIndex: number;
    tempo?: number;
    pontos?: number;
  }>;
};

const LS_AI_PROVIDER = "quiz_co_ai_provider";
const LS_AI_LANGUAGE = "quiz_co_ai_language";
const LS_AI_MODEL = "quiz_co_ai_model";
const LS_AI_KEY_PREFIX = "quiz_co_ai_api_key_";

type Modo = "escrever" | "colar" | "ia";

const MODOS: { id: Modo; titulo: string; texto: string }[] = [
  { id: "escrever", titulo: "Escrever", texto: "Uma pergunta por vez" },
  { id: "colar", titulo: "Colar várias", texto: "De um texto pronto" },
  { id: "ia", titulo: "Gerar com IA", texto: "A partir de um tema" },
];

const EXEMPLO_COLAR = `Qual time ganhou o Brasileirão de 2023?
A) Flamengo
B) Palmeiras
C) Botafogo
Correta: B

Quantos jogadores cada time tem em campo?
A) 10
B) 11
C) 12
* B`;

/** Painel "Adicionar perguntas": escrever uma, colar várias de um texto ou gerar com IA. */
export function QuizEditor({
  quiz,
  loading,
  onLoading,
  onNotify,
  onQuizUpdated,
}: {
  quiz: Quiz;
  loading: boolean;
  onLoading: (v: boolean) => void;
  onNotify: (m: { type: "success" | "error"; text: string }) => void;
  onQuizUpdated: (q: Quiz) => void;
}) {
  const [modo, setModo] = useState<Modo>("escrever");
  const padraoTempo = quiz.tempoPadrao ?? 20;
  const padraoPontos = quiz.pontosPadrao ?? 1;
  const erro = useCallback((text: string) => onNotify({ type: "error", text }), [onNotify]);

  /* ---------- lote (colar e IA) ---------- */
  const [loteTempo, setLoteTempo] = useState<number | undefined>(undefined);
  const [lotePontos, setLotePontos] = useState<number | undefined>(undefined);

  const enviarLote = useCallback(
    async (drafts: ParsedQuestionDraft[], origem: string) => {
      if (drafts.length === 0) {
        erro("Nenhuma pergunta pronta para adicionar.");
        return false;
      }
      try {
        onLoading(true);
        const data = await quizApi.bulkQuestions(quiz.id, {
          questions: drafts.map((d) => ({ ...d, tempo: loteTempo ?? padraoTempo, pontos: lotePontos ?? padraoPontos })),
        });
        if (!data.ok) throw new Error("Não deu para adicionar as perguntas.");
        onQuizUpdated(data.quiz);
        const pulou = typeof data.skipped === "number" && data.skipped > 0 ? ` ${data.skipped} ficaram de fora por formato inválido.` : "";
        onNotify({ type: "success", text: `${origem}: ${data.added ?? drafts.length} pergunta(s) adicionada(s).${pulou}` });
        return true;
      } catch (e) {
        erro(e instanceof Error ? e.message : "Não deu para adicionar as perguntas.");
        return false;
      } finally {
        onLoading(false);
      }
    },
    [quiz.id, loteTempo, lotePontos, padraoTempo, padraoPontos, onLoading, onNotify, onQuizUpdated, erro],
  );

  /* ---------- colar ---------- */
  const [texto, setTexto] = useState("");
  const lido = useMemo(() => (texto.trim() ? parseBulkQuestions(texto) : { ok: [], errors: [] }), [texto]);

  /* ---------- IA ---------- */
  const [aiProvider, setAiProvider] = useState<AiProvider>(DEFAULT_AI_PROVIDER);
  const [aiLanguage, setAiLanguage] = useState<AiLanguage>("pt-BR");
  const [aiKey, setAiKey] = useState("");
  const [aiModel, setAiModel] = useState(defaultModelForProvider(DEFAULT_AI_PROVIDER));
  const [aiTopic, setAiTopic] = useState("");
  const [aiCount, setAiCount] = useState(5);
  const [aiDifficulty, setAiDifficulty] = useState("médio");
  const [aiPreview, setAiPreview] = useState<ParsedQuestionDraft[] | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    let provider = (window.localStorage.getItem(LS_AI_PROVIDER) as AiProvider | null) ?? DEFAULT_AI_PROVIDER;
    const language = (window.localStorage.getItem(LS_AI_LANGUAGE) as AiLanguage | null) ?? "pt-BR";
    let model = window.localStorage.getItem(LS_AI_MODEL) ?? defaultModelForProvider(provider);
    if (provider === "openrouter" && DEPRECATED_OPENROUTER_MODELS.has(model)) {
      provider = DEFAULT_AI_PROVIDER;
      model = defaultModelForProvider(provider);
      window.localStorage.setItem(LS_AI_PROVIDER, provider);
      window.localStorage.setItem(LS_AI_MODEL, model);
    } else if (provider === "gemini" && DEPRECATED_GEMINI_MODELS.has(model)) {
      model = defaultModelForProvider("gemini");
      window.localStorage.setItem(LS_AI_MODEL, model);
    }
    setAiProvider(provider);
    setAiLanguage(language);
    setAiModel(model);
    setAiKey(window.localStorage.getItem(`${LS_AI_KEY_PREFIX}${provider}`) ?? "");
  }, []);

  const guardarChave = (k: string) => {
    setAiKey(k);
    const nome = `${LS_AI_KEY_PREFIX}${aiProvider}`;
    if (k.trim()) window.localStorage.setItem(nome, k.trim());
    else window.localStorage.removeItem(nome);
  };
  const trocarProvedor = (provider: AiProvider) => {
    setAiProvider(provider);
    const modelo = defaultModelForProvider(provider);
    setAiModel(modelo);
    window.localStorage.setItem(LS_AI_PROVIDER, provider);
    window.localStorage.setItem(LS_AI_MODEL, modelo);
    setAiKey(window.localStorage.getItem(`${LS_AI_KEY_PREFIX}${provider}`) ?? "");
  };

  const gerar = async () => {
    if (!aiKey.trim()) return erro("Cole a chave da IA em Configurar IA.");
    if (!aiTopic.trim()) return erro("Diga o tema das perguntas.");
    try {
      onLoading(true);
      const drafts = await generateQuestionsWithAI({
        provider: aiProvider,
        apiKey: aiKey.trim(),
        model: aiModel.trim(),
        topic: aiTopic.trim(),
        count: aiCount,
        difficulty: aiDifficulty,
        language: aiLanguage,
      });
      setAiPreview(drafts);
      onNotify({ type: "success", text: `A IA sugeriu ${drafts.length} pergunta(s). Confira as respostas antes de adicionar.` });
    } catch (e) {
      erro(e instanceof Error ? e.message : "A IA não respondeu. Tente de novo.");
    } finally {
      onLoading(false);
    }
  };

  const nomeProvedor = { gemini: "Gemini", groq: "Groq", openrouter: "OpenRouter", openai: "OpenAI" }[aiProvider];

  return (
    <section className="rounded-xl bg-campo-900/80 p-5 ring-1 ring-white/[0.08]">
      <h3 className="text-2xl font-extrabold">Adicionar perguntas</h3>

      <div role="tablist" aria-label="Como adicionar" className="mt-4 grid grid-cols-3 gap-1 rounded-lg bg-black/30 p-1">
        {MODOS.map((m) => (
          <button
            key={m.id}
            type="button"
            role="tab"
            aria-selected={modo === m.id}
            onClick={() => setModo(m.id)}
            className={`rounded-md px-2 py-2 text-left transition ${modo === m.id ? "bg-placar text-campo-950" : "text-zinc-300 hover:bg-white/5"}`}
          >
            <span className="block text-sm font-semibold leading-tight">{m.titulo}</span>
            <span className={`block text-[11px] leading-tight ${modo === m.id ? "text-campo-950/70" : "text-zinc-500"}`}>{m.texto}</span>
          </button>
        ))}
      </div>

      <div className="mt-5">
        {modo === "escrever" && (
          <FormPergunta
            padraoTempo={padraoTempo}
            padraoPontos={padraoPontos}
            rotuloSalvar="Adicionar pergunta"
            ocupado={loading}
            focar
            limparAoSalvar
            onErro={erro}
            onSalvar={async (r) => {
              try {
                onLoading(true);
                const data = await quizApi.addQuestion(quiz.id, { ...r, tempo: r.tempo ?? padraoTempo, pontos: r.pontos ?? padraoPontos });
                if (!data.ok) throw new Error();
                onQuizUpdated(data.quiz);
                onNotify({ type: "success", text: `Pergunta ${data.quiz.perguntas.length} adicionada. Pode escrever a próxima.` });
                return true;
              } catch {
                erro("Não deu para adicionar a pergunta. Tente de novo.");
                return false;
              } finally {
                onLoading(false);
              }
            }}
          />
        )}

        {modo === "colar" && (
          <div className="space-y-4">
            <p className="text-sm text-zinc-400">
              Uma pergunta por bloco, com uma linha em branco entre elas. Alternativas começam com <code className="text-placar">A)</code>, <code className="text-placar">B)</code>… e a correta vai em{" "}
              <code className="text-placar">Correta: B</code> (ou <code className="text-placar">* B</code>).
            </p>
            <textarea
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              rows={10}
              placeholder="Cole aqui as perguntas no formato acima."
              className="campo-texto resize-y font-mono text-[13px] leading-relaxed"
            />
            {!texto.trim() ? (
              <button type="button" onClick={() => setTexto(EXEMPLO_COLAR)} className="text-sm font-medium text-placar hover:underline">
                Colar um exemplo para ver como funciona
              </button>
            ) : (
              <div className="space-y-2">
                <p className="text-sm">
                  <span className="font-semibold text-ok">{lido.ok.length} pronta(s)</span>
                  {lido.errors.length > 0 ? <span className="text-red-300">, {lido.errors.length} com problema</span> : null}
                </p>
                {lido.errors.length > 0 ? (
                  <ul className="space-y-1 rounded-md bg-red-950/30 p-3 text-sm text-red-200 ring-1 ring-red-500/25">
                    {lido.errors.slice(0, 5).map((e) => (
                      <li key={e}>{e}</li>
                    ))}
                  </ul>
                ) : null}
                <ListaPrevia drafts={lido.ok} />
              </div>
            )}
            <TempoPontos
              rotulo="Cada pergunta"
              tempo={loteTempo}
              pontos={lotePontos}
              padraoTempo={padraoTempo}
              padraoPontos={padraoPontos}
              onChange={(t, p) => {
                setLoteTempo(t);
                setLotePontos(p);
              }}
            />
            <button
              type="button"
              className="btn-primary px-4 py-2.5 text-sm"
              disabled={loading || lido.ok.length === 0}
              onClick={async () => {
                if (await enviarLote(lido.ok, "Texto colado")) setTexto("");
              }}
            >
              {loading ? "Adicionando…" : lido.ok.length ? `Adicionar ${lido.ok.length} pergunta(s)` : "Adicionar perguntas"}
            </button>
          </div>
        )}

        {modo === "ia" && (
          <div className="space-y-4">
            <details open={!aiKey} className="rounded-lg bg-black/20 p-3 ring-1 ring-white/[0.08]">
              <summary className="cursor-pointer text-sm font-medium text-zinc-200">
                Configurar IA {aiKey ? <span className="text-ok">({nomeProvedor}, chave salva)</span> : <span className="text-placar">(falta a chave)</span>}
              </summary>
              <div className="mt-3 space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-1.5 block text-sm text-zinc-400">Provedor</span>
                    <select value={aiProvider} onChange={(e) => trocarProvedor(e.target.value as AiProvider)} className="campo-texto">
                      <option value="gemini">Google Gemini (grátis, recomendado)</option>
                      <option value="groq">Groq (grátis, rápido)</option>
                      <option value="openrouter">OpenRouter (grátis, instável)</option>
                      <option value="openai">OpenAI (pago)</option>
                    </select>
                  </label>
                  <label className="block">
                    <span className="mb-1.5 block text-sm text-zinc-400">Modelo</span>
                    <select
                      value={aiModel}
                      onChange={(e) => {
                        setAiModel(e.target.value);
                        window.localStorage.setItem(LS_AI_MODEL, e.target.value);
                      }}
                      className="campo-texto"
                    >
                      {!SUGGESTED_MODELS[aiProvider].some((m) => m.id === aiModel) ? <option value={aiModel}>{aiModel} (atual)</option> : null}
                      {SUGGESTED_MODELS[aiProvider].map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <label className="block">
                  <span className="mb-1.5 block text-sm text-zinc-400">Chave da API {nomeProvedor}</span>
                  <input
                    type="password"
                    autoComplete="off"
                    value={aiKey}
                    onChange={(e) => guardarChave(e.target.value)}
                    placeholder={aiProvider === "gemini" ? "AIza…" : aiProvider === "groq" ? "gsk_…" : "sk-…"}
                    className="campo-texto"
                  />
                </label>
                <p className="text-xs text-zinc-500">
                  {FREE_AI_PROVIDER_HINTS[aiProvider]} A chave fica só neste navegador. Pegue uma em{" "}
                  <a className="text-placar hover:underline" href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">Gemini</a>,{" "}
                  <a className="text-placar hover:underline" href="https://console.groq.com/keys" target="_blank" rel="noreferrer">Groq</a>,{" "}
                  <a className="text-placar hover:underline" href="https://openrouter.ai/keys" target="_blank" rel="noreferrer">OpenRouter</a> ou{" "}
                  <a className="text-placar hover:underline" href="https://platform.openai.com/api-keys" target="_blank" rel="noreferrer">OpenAI</a>.
                </p>
              </div>
            </details>

            <label className="block">
              <span className="mb-1.5 block text-sm text-zinc-400">Tema</span>
              <input
                type="text"
                value={aiTopic}
                onChange={(e) => setAiTopic(e.target.value)}
                placeholder="Ex.: Copa do Mundo de 2002, história do Flamengo…"
                className="campo-texto"
              />
            </label>
            <div className="grid grid-cols-3 gap-3">
              <label className="block">
                <span className="mb-1.5 block text-sm text-zinc-400">Quantas</span>
                <input type="number" min={1} max={30} value={aiCount} onChange={(e) => setAiCount(Math.min(30, Math.max(1, Number(e.target.value) || 1)))} className="campo-texto" />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-sm text-zinc-400">Dificuldade</span>
                <select value={aiDifficulty} onChange={(e) => setAiDifficulty(e.target.value)} className="campo-texto">
                  <option value="fácil">Fácil</option>
                  <option value="médio">Média</option>
                  <option value="difícil">Difícil</option>
                </select>
              </label>
              <label className="block">
                <span className="mb-1.5 block text-sm text-zinc-400">Idioma</span>
                <select
                  value={aiLanguage}
                  onChange={(e) => {
                    setAiLanguage(e.target.value as AiLanguage);
                    window.localStorage.setItem(LS_AI_LANGUAGE, e.target.value);
                  }}
                  className="campo-texto"
                >
                  <option value="pt-BR">Português</option>
                  <option value="en">Inglês</option>
                  <option value="es">Espanhol</option>
                </select>
              </label>
            </div>
            <button type="button" className="btn-secondary px-4 py-2.5 text-sm" onClick={() => void gerar()} disabled={loading}>
              {loading ? "Gerando…" : aiPreview ? "Gerar outras" : "Gerar sugestões"}
            </button>

            {aiPreview && aiPreview.length > 0 ? (
              <div className="space-y-3">
                <p className="rounded-md bg-placar/10 px-3 py-2 text-sm text-placar ring-1 ring-placar/25">
                  IA erra, principalmente em temas de nicho. Confira a resposta marcada em verde (clique em outra letra para trocar) e tire o que não quiser.
                </p>
                <ul className="space-y-3">
                  {aiPreview.map((q, i) => (
                    <li key={i} className="rounded-lg bg-black/25 p-3 ring-1 ring-white/[0.08]">
                      <div className="mb-2 flex items-start gap-2">
                        <span className="mt-0.5 text-sm font-bold text-placar">{i + 1}.</span>
                        <textarea
                          rows={2}
                          value={q.enunciado}
                          onChange={(e) => setAiPreview((l) => l && l.map((x, j) => (j === i ? { ...x, enunciado: e.target.value } : x)))}
                          className="campo-texto resize-y"
                        />
                        <button
                          type="button"
                          aria-label={`Tirar a sugestão ${i + 1}`}
                          onClick={() => setAiPreview((l) => l && l.filter((_, j) => j !== i))}
                          className="grid h-10 w-8 shrink-0 place-items-center rounded-md text-zinc-500 hover:bg-white/5 hover:text-zinc-100"
                        >
                          ×
                        </button>
                      </div>
                      <Alternativas
                        nomeGrupo={`ia${i}`}
                        alternativas={q.alternativas}
                        corretaIndex={q.corretaIndex}
                        onChange={(alternativas, corretaIndex) =>
                          setAiPreview((l) => l && l.map((x, j) => (j === i ? { ...x, alternativas, corretaIndex } : x)))
                        }
                      />
                    </li>
                  ))}
                </ul>
                <TempoPontos
                  rotulo="Cada pergunta"
                  tempo={loteTempo}
                  pontos={lotePontos}
                  padraoTempo={padraoTempo}
                  padraoPontos={padraoPontos}
                  onChange={(t, p) => {
                    setLoteTempo(t);
                    setLotePontos(p);
                  }}
                />
                <button
                  type="button"
                  className="btn-primary px-4 py-2.5 text-sm"
                  disabled={loading}
                  onClick={async () => {
                    const limpas = aiPreview
                      .map((q) => ({ ...q, alternativas: q.alternativas.map((a) => a.trim()) }))
                      .filter((q) => q.enunciado.trim() && q.alternativas.filter(Boolean).length >= 2 && q.alternativas[q.corretaIndex]);
                    if (await enviarLote(limpas, "IA")) setAiPreview(null);
                  }}
                >
                  {loading ? "Adicionando…" : `Adicionar ${aiPreview.length} ao quiz`}
                </button>
              </div>
            ) : null}
          </div>
        )}
      </div>
    </section>
  );
}

function ListaPrevia({ drafts }: { drafts: ParsedQuestionDraft[] }) {
  if (drafts.length === 0) return null;
  return (
    <ol className="max-h-64 space-y-2 overflow-y-auto rounded-md bg-black/20 p-3 ring-1 ring-white/[0.08]">
      {drafts.map((d, i) => (
        <li key={i} className="text-sm">
          <span className="font-semibold">
            {i + 1}. {d.enunciado}
          </span>
          <span className="mt-0.5 block text-zinc-400">
            Resposta: <span className="text-ok">{d.alternativas[d.corretaIndex]}</span>
            <span className="text-zinc-500"> (de {d.alternativas.length})</span>
          </span>
        </li>
      ))}
    </ol>
  );
}
