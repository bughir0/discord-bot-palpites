"use client";

import { useEffect, useState } from "react";
import { StatusPanel } from "./StatusPanel";
import { type Quiz } from "./QuizEditor";
import { Biblioteca, QuizDetalhe, duracao } from "./Quizzes";
import { SmartTimePicker } from "./SmartTimePicker";
import { formatQuizTime } from "@/lib/quiz/formatQuizTime";
import { quizApi } from "@/lib/quiz-api";

type BotConfig = {
  defaultChannelId?: string;
  defaultQuestionTime?: number;
  rankingEnabled?: boolean;
};

type NavId = "inicio" | "quizzes" | "config" | "fluxo";

const NAV_ITEMS: { id: NavId; label: string }[] = [
  { id: "inicio", label: "Início" },
  { id: "quizzes", label: "Quizzes" },
  { id: "config", label: "Bot" },
  { id: "fluxo", label: "Como usar" },
];

function lerLs(chave: string, padrao: string) {
  if (typeof window === "undefined") return padrao;
  return window.localStorage.getItem(chave) ?? padrao;
}

export function QuizPanel() {
  const [nav, setNav] = useState<NavId>("inicio");
  const [config, setConfig] = useState<BotConfig>({});
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [carregado, setCarregado] = useState(false);
  const [aberto, setAberto] = useState<string | null>(null);
  const [cfgForm, setCfgForm] = useState({ defaultChannelId: "", defaultQuestionTime: 20, rankingEnabled: true });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [statusIntervalSec, setStatusIntervalSec] = useState(() => {
    const n = Number(lerLs("statusIntervalSec", "1"));
    return Number.isFinite(n) ? Math.min(10, Math.max(1, Math.floor(n))) : 1;
  });
  const [statusOnlyWhenActive, setStatusOnlyWhenActive] = useState(() => lerLs("statusOnlyWhenActive", "true") !== "false");

  const notify = (m: { type: "success" | "error"; text: string }) => {
    setMessage(m);
    setTimeout(() => setMessage((x) => (x === m ? null : x)), m.type === "error" ? 6000 : 4000);
  };

  useEffect(() => {
    window.localStorage.setItem("statusIntervalSec", String(statusIntervalSec));
  }, [statusIntervalSec]);
  useEffect(() => {
    window.localStorage.setItem("statusOnlyWhenActive", String(statusOnlyWhenActive));
  }, [statusOnlyWhenActive]);

  useEffect(() => {
    (async () => {
      try {
        const data = await quizApi.getConfig();
        setConfig(data.config ?? {});
        setCfgForm({
          defaultChannelId: data.config?.defaultChannelId ?? "",
          defaultQuestionTime: data.config?.defaultQuestionTime ?? 20,
          rankingEnabled: data.config?.rankingEnabled ?? true,
        });
      } catch {
        /* sem config */
      }
      try {
        const data = await quizApi.listQuizzes();
        setQuizzes(data.quizzes ?? []);
      } catch (e) {
        notify({ type: "error", text: e instanceof Error ? e.message : "Não deu para carregar os quizzes." });
      } finally {
        setCarregado(true);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const saveConfig = async () => {
    try {
      setLoading(true);
      const data = await quizApi.saveConfig(cfgForm);
      setConfig(data.config);
      notify({ type: "success", text: "Configuração do bot salva." });
    } catch {
      notify({ type: "error", text: "Não deu para salvar. O bot está no ar?" });
    } finally {
      setLoading(false);
    }
  };

  const irPara = (id: NavId) => {
    setNav(id);
    if (id !== "quizzes") setAberto(null);
  };
  const atualizar = (q: Quiz) => setQuizzes((l) => l.map((x) => (x.id === q.id ? q : x)));
  const quizAberto = aberto ? quizzes.find((q) => q.id === aberto) ?? null : null;
  const totalPerguntas = quizzes.reduce((n, q) => n + (q.perguntas?.length ?? 0), 0);

  return (
    <div className="quiz-app shell">
      {message ? (
        <div className={`toast ${message.type}`} role="status">
          {message.text}
        </div>
      ) : null}

      <header className="dock dock-integrated">
        <nav className="dock-nav" aria-label="Seções do painel do quiz">
          {NAV_ITEMS.map(({ id, label }) => (
            <button key={id} type="button" className={nav === id ? "dock-link active" : "dock-link"} onClick={() => irPara(id)} aria-current={nav === id ? "page" : undefined}>
              {label}
            </button>
          ))}
        </nav>
      </header>

      <div className="viewport">
        <main className="page-content" key={nav}>
          {nav === "inicio" && (
            <div className="space-y-6">
              <section className="grid gap-6 lg:grid-cols-[1.1fr_1fr]">
                <div className="rounded-xl bg-campo-900/70 p-6 ring-1 ring-white/[0.08]">
                  <h1 className="text-5xl font-black leading-none">Painel do quiz</h1>
                  <p className="mt-3 max-w-[48ch] text-zinc-400">Monte os quizzes aqui e rode no Discord com um comando. O bot usa os mesmos dados.</p>
                  <dl className="mt-6 flex gap-8">
                    <div>
                      <dt className="text-sm text-zinc-500">quizzes</dt>
                      <dd className="font-titulo text-4xl font-black">{quizzes.length}</dd>
                    </div>
                    <div>
                      <dt className="text-sm text-zinc-500">perguntas</dt>
                      <dd className="font-titulo text-4xl font-black">{totalPerguntas}</dd>
                    </div>
                  </dl>
                  <div className="mt-6 flex flex-wrap gap-3">
                    <button type="button" className="btn-primary px-5 py-2.5 text-sm" onClick={() => irPara("quizzes")}>
                      {quizzes.length === 0 ? "Criar o primeiro quiz" : "Ver quizzes"}
                    </button>
                    <button type="button" className="btn-secondary px-5 py-2.5 text-sm" onClick={() => irPara("fluxo")}>
                      Como usar
                    </button>
                  </div>
                </div>
                <div className="rounded-xl bg-campo-900/70 p-2 ring-1 ring-white/[0.08]">
                  <StatusPanel intervalMs={statusIntervalSec * 1000} activeOnly={statusOnlyWhenActive} inactiveIntervalMs={5000} />
                </div>
              </section>

              {quizzes.length > 0 ? (
                <section>
                  <h2 className="mb-3 text-2xl font-extrabold">Últimos quizzes</h2>
                  <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {quizzes
                      .slice(-3)
                      .reverse()
                      .map((q) => (
                        <li key={q.id}>
                          <button
                            type="button"
                            onClick={() => {
                              setNav("quizzes");
                              setAberto(q.id);
                            }}
                            className="w-full rounded-xl bg-campo-900/60 p-4 text-left ring-1 ring-white/[0.08] transition hover:ring-placar/40"
                          >
                            <span className="block text-xl font-extrabold">{q.titulo}</span>
                            <span className="text-sm text-zinc-400">
                              {q.perguntas?.length ?? 0} perguntas, {duracao(q)}
                            </span>
                          </button>
                        </li>
                      ))}
                  </ul>
                </section>
              ) : null}

              <details className="rounded-xl bg-black/20 p-4 ring-1 ring-white/[0.06]">
                <summary className="cursor-pointer text-sm text-zinc-400">Preferências do status ao vivo</summary>
                <div className="mt-3 flex flex-wrap items-end gap-6">
                  <label className="block">
                    <span className="mb-1.5 block text-sm text-zinc-400">Atualizar a cada (segundos)</span>
                    <input type="number" min={1} max={10} value={statusIntervalSec} onChange={(e) => setStatusIntervalSec(Math.min(10, Math.max(1, Number(e.target.value) || 1)))} className="campo-texto w-28" />
                  </label>
                  <label className="flex items-center gap-2 pb-2 text-sm text-zinc-300">
                    <input type="checkbox" checked={statusOnlyWhenActive} onChange={(e) => setStatusOnlyWhenActive(e.target.checked)} />
                    Atualizar devagar quando não há quiz rodando
                  </label>
                </div>
              </details>
            </div>
          )}

          {nav === "quizzes" &&
            (!carregado ? (
              <p className="py-16 text-center text-zinc-400">Carregando quizzes…</p>
            ) : quizAberto ? (
              <QuizDetalhe
                key={quizAberto.id}
                quiz={quizAberto}
                loading={loading}
                setLoading={setLoading}
                avisar={notify}
                onVoltar={() => setAberto(null)}
                onAtualizado={atualizar}
                onExcluido={(id) => {
                  setQuizzes((l) => l.filter((x) => x.id !== id));
                  setAberto(null);
                }}
              />
            ) : (
              <Biblioteca
                quizzes={quizzes}
                loading={loading}
                setLoading={setLoading}
                avisar={notify}
                onCriado={(q) => {
                  setQuizzes((l) => [...l, q]);
                  setAberto(q.id);
                }}
                onAbrir={setAberto}
              />
            ))}

          {nav === "config" && (
            <section className="max-w-2xl space-y-5 rounded-xl bg-campo-900/70 p-6 ring-1 ring-white/[0.08]">
              <div>
                <h1 className="text-4xl font-black">Configuração do bot</h1>
                <p className="mt-1 text-zinc-400">Vale quando o comando no Discord não diz o canal ou o tempo.</p>
              </div>
              <label className="block">
                <span className="mb-1.5 block text-sm text-zinc-400">Canal padrão (ID)</span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={cfgForm.defaultChannelId}
                  onChange={(e) => setCfgForm((f) => ({ ...f, defaultChannelId: e.target.value.replace(/\D/g, "") }))}
                  placeholder="Clique com o botão direito no canal → Copiar ID"
                  className="campo-texto"
                />
                <span className="mt-1 block text-xs text-zinc-500">Precisa do Modo desenvolvedor ligado no Discord (Configurações → Avançado).</span>
              </label>
              <SmartTimePicker
                variant="inline"
                label="Tempo padrão por pergunta"
                value={cfgForm.defaultQuestionTime}
                onChange={(defaultQuestionTime) => setCfgForm((f) => ({ ...f, defaultQuestionTime }))}
                hint="Usado quando a pergunta não tem tempo próprio."
              />
              <label className="flex items-center gap-2 text-sm text-zinc-200">
                <input type="checkbox" checked={cfgForm.rankingEnabled} onChange={(e) => setCfgForm((f) => ({ ...f, rankingEnabled: e.target.checked }))} />
                Mostrar o ranking no fim do quiz
              </label>
              <div className="flex flex-wrap items-center gap-4">
                <button type="button" className="btn-primary px-5 py-2.5 text-sm" onClick={() => void saveConfig()} disabled={loading}>
                  {loading ? "Salvando…" : "Salvar"}
                </button>
                <span className="text-sm text-zinc-500">
                  Salvo agora: canal {config.defaultChannelId || "não definido"}, {formatQuizTime(config.defaultQuestionTime ?? 20)}, ranking {config.rankingEnabled === false ? "desligado" : "ligado"}.
                </span>
              </div>
            </section>
          )}

          {nav === "fluxo" && (
            <section className="space-y-6">
              <div>
                <h1 className="text-4xl font-black">Como usar</h1>
                <p className="mt-1 text-zinc-400">Do painel ao quiz rodando no canal.</p>
              </div>
              <ol className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                {[
                  ["Crie o quiz", "Em Quizzes, clique em Novo quiz e dê um nome. Tempo e pontos por pergunta podem ficar no padrão."],
                  ["Adicione perguntas", "Escreva uma por vez, cole várias de um texto pronto ou peça para a IA sugerir e revise as respostas."],
                  ["Rode no Discord", "No quiz, clique em Copiar comando e cole no canal. Dá para escolher outro canal com a opção canal."],
                  ["Veja o resultado", "O status ao vivo aparece no Início. No fim, o bot publica o ranking e dá as pimentinhas."],
                ].map(([t, d], i) => (
                  <li key={t} className="rounded-xl bg-campo-900/60 p-5 ring-1 ring-white/[0.08]">
                    <span className="font-titulo text-3xl font-black text-placar">{i + 1}</span>
                    <h2 className="mt-2 text-2xl font-extrabold">{t}</h2>
                    <p className="mt-1 text-sm text-zinc-400">{d}</p>
                  </li>
                ))}
              </ol>
              <div className="rounded-xl bg-black/30 p-5 ring-1 ring-white/[0.08]">
                <h2 className="text-2xl font-extrabold">Comandos no Discord</h2>
                <dl className="mt-3 grid gap-x-8 gap-y-3 text-sm sm:grid-cols-[auto_1fr]">
                  <dt><code className="text-placar">/quiz start quiz_id:…</code></dt>
                  <dd className="text-zinc-400">Começa o quiz no canal atual (ou no canal padrão).</dd>
                  <dt><code className="text-placar">/quiz stop</code></dt>
                  <dd className="text-zinc-400">Para o quiz que está rodando no canal.</dd>
                  <dt><code className="text-placar">/quiz list</code></dt>
                  <dd className="text-zinc-400">Lista os quizzes com os IDs.</dd>
                </dl>
              </div>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
