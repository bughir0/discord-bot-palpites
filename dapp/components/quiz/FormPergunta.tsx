"use client";

import { useEffect, useRef, useState } from "react";
import { SmartTimePicker } from "./SmartTimePicker";
import { formatQuizTime } from "@/lib/quiz/formatQuizTime";

export type RascunhoPergunta = {
  enunciado: string;
  alternativas: string[];
  corretaIndex: number;
  tempo?: number;
  pontos?: number;
};

const LETRAS = "ABCDEF";

/** Valida e limpa o rascunho. Retorna a mensagem de erro, ou o rascunho pronto para a API. */
export function validarPergunta(r: RascunhoPergunta): string | { enunciado: string; alternativas: string[]; corretaIndex: number } {
  if (!r.enunciado.trim()) return "Escreva a pergunta.";
  const correta = (r.alternativas[r.corretaIndex] ?? "").trim();
  const alternativas = r.alternativas.map((a) => a.trim()).filter(Boolean);
  if (alternativas.length < 2) return "Preencha pelo menos 2 alternativas.";
  if (!correta) return "Marque qual alternativa é a correta (clique na letra).";
  if (new Set(alternativas.map((a) => a.toLowerCase())).size !== alternativas.length) return "Há alternativas repetidas.";
  return { enunciado: r.enunciado.trim(), alternativas, corretaIndex: alternativas.indexOf(correta) };
}

/** Lista de alternativas: clique na letra para marcar a correta; dá para ter de 2 a 6. */
export function Alternativas({
  alternativas,
  corretaIndex,
  onChange,
  nomeGrupo,
}: {
  alternativas: string[];
  corretaIndex: number;
  onChange: (alternativas: string[], corretaIndex: number) => void;
  nomeGrupo: string;
}) {
  return (
    <div className="space-y-2" role="radiogroup" aria-label="Alternativas">
      {alternativas.map((alt, i) => {
        const certa = i === corretaIndex;
        return (
          <div key={i} className="flex items-center gap-2">
            <button
              type="button"
              role="radio"
              aria-checked={certa}
              aria-label={`Marcar ${LETRAS[i]} como correta`}
              onClick={() => onChange(alternativas, i)}
              className={`grid h-10 w-10 shrink-0 place-items-center rounded-md text-sm font-bold transition ${
                certa ? "bg-ok text-campo-950 shadow-[0_0_16px_-4px_rgba(95,211,141,0.8)]" : "bg-black/30 text-zinc-400 ring-1 ring-white/10 hover:text-zinc-100 hover:ring-white/30"
              }`}
              title={certa ? "Esta é a correta" : "Marcar como correta"}
            >
              {certa ? "✓" : LETRAS[i]}
            </button>
            <input
              type="text"
              name={`${nomeGrupo}-alt-${i}`}
              value={alt}
              onChange={(e) => {
                const novas = [...alternativas];
                novas[i] = e.target.value;
                onChange(novas, corretaIndex);
              }}
              placeholder={certa ? "Resposta correta" : `Alternativa ${LETRAS[i]}`}
              className={`campo-texto ${certa ? "!shadow-[inset_0_0_0_1px_rgba(95,211,141,0.55)]" : ""}`}
            />
            {alternativas.length > 2 ? (
              <button
                type="button"
                aria-label={`Remover alternativa ${LETRAS[i]}`}
                onClick={() => {
                  const novas = alternativas.filter((_, j) => j !== i);
                  const novaCorreta = i === corretaIndex ? 0 : i < corretaIndex ? corretaIndex - 1 : corretaIndex;
                  onChange(novas, novaCorreta);
                }}
                className="grid h-10 w-8 shrink-0 place-items-center rounded-md text-zinc-500 transition hover:bg-white/5 hover:text-zinc-100"
              >
                ×
              </button>
            ) : (
              <span className="w-8 shrink-0" />
            )}
          </div>
        );
      })}
      {alternativas.length < 6 ? (
        <button
          type="button"
          onClick={() => onChange([...alternativas, ""], corretaIndex)}
          className="ml-12 text-sm font-medium text-placar hover:underline"
        >
          + Alternativa
        </button>
      ) : null}
    </div>
  );
}

/** Tempo e pontos: mostra o padrão do quiz e só abre os campos quando a pessoa quer mudar. */
export function TempoPontos({
  tempo,
  pontos,
  padraoTempo,
  padraoPontos,
  onChange,
  rotulo = "Tempo e pontos",
}: {
  tempo?: number;
  pontos?: number;
  padraoTempo: number;
  padraoPontos: number;
  onChange: (tempo: number | undefined, pontos: number | undefined) => void;
  rotulo?: string;
}) {
  const personalizado = tempo !== undefined || pontos !== undefined;
  const [aberto, setAberto] = useState(personalizado);
  const t = tempo ?? padraoTempo;
  const p = pontos ?? padraoPontos;
  if (!aberto) {
    return (
      <p className="text-sm text-zinc-400">
        {rotulo}: <span className="text-zinc-200">{formatQuizTime(t)}</span> e <span className="text-zinc-200">{p} {p === 1 ? "ponto" : "pontos"}</span>
        {personalizado ? "" : " (padrão do quiz)"}.{" "}
        <button type="button" onClick={() => setAberto(true)} className="font-medium text-placar hover:underline">
          Alterar
        </button>
      </p>
    );
  }
  return (
    <div className="grid gap-3 rounded-lg bg-black/20 p-3 ring-1 ring-white/[0.08] sm:grid-cols-[1fr_8rem]">
      <SmartTimePicker variant="inline" label="Tempo para responder" value={t} onChange={(v) => onChange(v, pontos)} presets={[15, 20, 30, 45, 60]} />
      <label className="block">
        <span className="mb-1.5 block text-sm text-zinc-400">Pontos</span>
        <input type="number" min={1} value={p} onChange={(e) => onChange(tempo, Math.max(1, Number(e.target.value) || 1))} className="campo-texto" />
      </label>
      <button
        type="button"
        onClick={() => {
          onChange(undefined, undefined);
          setAberto(false);
        }}
        className="text-left text-sm text-zinc-400 hover:text-zinc-100 sm:col-span-2"
      >
        Voltar ao padrão do quiz ({formatQuizTime(padraoTempo)}, {padraoPontos} pt)
      </button>
    </div>
  );
}

const VAZIA: RascunhoPergunta = { enunciado: "", alternativas: ["", "", "", ""], corretaIndex: 0 };

/** Formulário de uma pergunta (criar ou editar). Ctrl+Enter salva. */
export function FormPergunta({
  inicial,
  padraoTempo,
  padraoPontos,
  rotuloSalvar,
  ocupado,
  focar = false,
  limparAoSalvar = false,
  onSalvar,
  onCancelar,
  onErro,
}: {
  inicial?: RascunhoPergunta;
  padraoTempo: number;
  padraoPontos: number;
  rotuloSalvar: string;
  ocupado: boolean;
  focar?: boolean;
  limparAoSalvar?: boolean;
  onSalvar: (r: { enunciado: string; alternativas: string[]; corretaIndex: number; tempo?: number; pontos?: number }) => Promise<boolean>;
  onCancelar?: () => void;
  onErro: (m: string) => void;
}) {
  const [r, setR] = useState<RascunhoPergunta>(inicial ?? VAZIA);
  const [chave, setChave] = useState(0);
  const campo = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (focar) campo.current?.focus();
  }, [focar, chave]);

  const salvar = async () => {
    const v = validarPergunta(r);
    if (typeof v === "string") return onErro(v);
    const ok = await onSalvar({ ...v, tempo: r.tempo, pontos: r.pontos });
    if (ok && limparAoSalvar) {
      setR({ ...VAZIA, tempo: r.tempo, pontos: r.pontos });
      setChave((k) => k + 1);
    }
  };

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        void salvar();
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
          e.preventDefault();
          void salvar();
        }
        if (e.key === "Escape" && onCancelar) onCancelar();
      }}
    >
      <label className="block">
        <span className="mb-1.5 block text-sm text-zinc-400">Pergunta</span>
        <textarea
          ref={campo}
          rows={2}
          value={r.enunciado}
          onChange={(e) => setR((x) => ({ ...x, enunciado: e.target.value }))}
          placeholder="Ex.: Qual time ganhou o Brasileirão de 2023?"
          className="campo-texto resize-y"
        />
      </label>
      <div>
        <span className="mb-1.5 block text-sm text-zinc-400">Alternativas: clique na letra da correta</span>
        <Alternativas
          key={chave}
          nomeGrupo={`p${chave}`}
          alternativas={r.alternativas}
          corretaIndex={r.corretaIndex}
          onChange={(alternativas, corretaIndex) => setR((x) => ({ ...x, alternativas, corretaIndex }))}
        />
      </div>
      <TempoPontos
        tempo={r.tempo}
        pontos={r.pontos}
        padraoTempo={padraoTempo}
        padraoPontos={padraoPontos}
        onChange={(tempo, pontos) => setR((x) => ({ ...x, tempo, pontos }))}
      />
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" className="btn-primary px-4 py-2.5 text-sm" disabled={ocupado}>
          {ocupado ? "Salvando…" : rotuloSalvar}
        </button>
        {onCancelar ? (
          <button type="button" className="btn-secondary px-4 py-2.5 text-sm" onClick={onCancelar} disabled={ocupado}>
            Cancelar
          </button>
        ) : null}
        <span className="hidden text-xs text-zinc-500 sm:inline">Ctrl + Enter salva</span>
      </div>
    </form>
  );
}
