"use client";

import { useMemo, useState } from "react";
import dados from "@/lib/comandos.json";

type Opcao = { nome: string; descricao: string; obrigatoria: boolean };
type Sub = { nome: string; descricao: string; opcoes: Opcao[] };
type Comando = { modulo: string; nome: string; descricao: string; equipe: boolean; subcomandos: Sub[]; opcoes: Opcao[] };

const GRUPOS: { id: string; rotulo: string; modulos: string[] }[] = [
  { id: "palpites", rotulo: "Palpites e rodadas", modulos: ["palpites"] },
  { id: "comunidade", rotulo: "Comunidade", modulos: ["comunidade", "extras", "estatisticas"] },
  { id: "temporada", rotulo: "Visuais, divisões, copa, álbum e análises", modulos: ["temporada"] },
  { id: "pontos", rotulo: "Pontos, loja e temporadas", modulos: ["points", "seasons"] },
  { id: "jogos", rotulo: "Eventos, quiz e bingo", modulos: ["events", "quiz", "bingo"] },
  { id: "chz", rotulo: "CHZ e carteiras", modulos: ["chz", "wallets"] },
  { id: "outros", rotulo: "Central, atendimento, ajuda e manutenção", modulos: ["painel", "tickets", "ajuda", "manutencao"] },
];

function Opcoes({ lista }: { lista: Opcao[] }) {
  if (!lista.length) return null;
  return (
    <span className="mt-1 flex flex-wrap gap-1.5">
      {lista.map((o) => (
        <span key={o.nome} title={o.descricao} className="rounded bg-white/[0.05] px-1.5 py-0.5 text-xs text-[#8A9A90]">
          {o.nome}
          {o.obrigatoria ? "" : "?"}
        </span>
      ))}
    </span>
  );
}

/** Lista completa dos comandos do bot, com busca e filtro por quem pode usar. */
export function ListaComandos() {
  const comandos = (dados as { comandos: Comando[] }).comandos;
  const [busca, setBusca] = useState("");
  const [quem, setQuem] = useState<"todos" | "membros" | "equipe">("todos");
  const filtrados = useMemo(() => {
    const q = busca.trim().toLowerCase().replace(/^\//, "");
    return comandos.filter((c) => {
      if (quem === "membros" && c.equipe) return false;
      if (quem === "equipe" && !c.equipe) return false;
      if (!q) return true;
      return [c.nome, c.descricao, ...c.subcomandos.flatMap((s) => [s.nome, s.descricao])].join(" ").toLowerCase().includes(q);
    });
  }, [comandos, busca, quem]);

  return (
    <div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <label className="sr-only" htmlFor="busca-cmd">Buscar comando</label>
        <input
          id="busca-cmd"
          type="search"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Buscar: pontos, duelo, ticket..."
          className="w-full rounded-lg bg-[#0A1C15] px-4 py-2.5 text-[#F2EFE6] ring-1 ring-white/[0.12] placeholder:text-[#8A9A90] focus:outline-none focus:ring-2 focus:ring-[#F7B731] sm:max-w-sm"
        />
        <div role="radiogroup" aria-label="Quem pode usar" className="flex gap-2">
          {(["todos", "membros", "equipe"] as const).map((q) => (
            <button
              key={q}
              type="button"
              role="radio"
              aria-checked={quem === q}
              onClick={() => setQuem(q)}
              className={`rounded-full px-4 py-2 text-sm font-semibold transition ${quem === q ? "bg-[#F7B731] text-[#05110C]" : "text-[#C0CAC3] ring-1 ring-white/[0.12] hover:text-[#F2EFE6]"}`}
            >
              {q === "todos" ? "Todos" : q === "membros" ? "Membros" : "Equipe"}
            </button>
          ))}
        </div>
        <span className="text-sm text-[#8A9A90] sm:ml-auto" aria-live="polite">
          {filtrados.length} de {comandos.length} comandos
        </span>
      </div>

      <div className="mt-8 space-y-10">
        {GRUPOS.map((g) => {
          const lista = filtrados.filter((c) => g.modulos.includes(c.modulo));
          if (!lista.length) return null;
          return (
            <div key={g.id}>
              <h3 className="font-[family-name:var(--fonte-titulo)] text-2xl font-black">{g.rotulo}</h3>
              <ul className="mt-4 !list-none divide-y divide-white/[0.06] rounded-2xl bg-[#0A1C15] !pl-0 ring-1 ring-white/[0.08]">
                {lista.map((c) => (
                  <li key={c.nome} className="px-5 py-4">
                    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      <code className="font-semibold text-[#F7B731]">/{c.nome}</code>
                      {c.equipe ? <span className="rounded-full px-2 py-0.5 text-xs text-[#C0CAC3] ring-1 ring-white/20">equipe</span> : null}
                      <span className="text-sm text-[#C0CAC3]">{c.descricao}</span>
                    </div>
                    <Opcoes lista={c.opcoes} />
                    {c.subcomandos.length ? (
                      <ul className="mt-3 grid !list-none gap-x-6 gap-y-2 !pl-0 sm:grid-cols-2">
                        {c.subcomandos.map((s) => (
                          <li key={s.nome} className="text-sm">
                            <code className="text-[#F2EFE6]">{s.nome}</code> <span className="text-[#8A9A90]">· {s.descricao}</span>
                            <Opcoes lista={s.opcoes} />
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
        {!filtrados.length ? <p className="text-[#C0CAC3]">Nenhum comando encontrado para “{busca}”.</p> : null}
      </div>
      <p className="mt-6 text-xs text-[#8A9A90]">Opções com “?” são opcionais. Passe o mouse sobre uma opção para ver o que ela faz.</p>
    </div>
  );
}
