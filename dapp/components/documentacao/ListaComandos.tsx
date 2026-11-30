"use client";

import { useMemo, useState } from "react";
import dados from "@/lib/comandos.json";
import { useIdioma } from "@/components/i18n/IdiomaProvider";
import { formatos } from "@/lib/i18n/idioma";

type Opcao = { nome: string; descricao: string; obrigatoria: boolean };
type Sub = { nome: string; descricao: string; opcoes: Opcao[] };
type Comando = { modulo: string; nome: string; descricao: string; equipe: boolean; subcomandos: Sub[]; opcoes: Opcao[] };

const GRUPOS: { id: string; rotulo: string; en: string; modulos: string[] }[] = [
  { id: "palpites", rotulo: "Palpites e rodadas", en: "Predictions and rounds", modulos: ["palpites"] },
  { id: "comunidade", rotulo: "Comunidade", en: "Community", modulos: ["comunidade", "extras", "estatisticas"] },
  { id: "temporada", rotulo: "Visuais, divisões, copa, álbum e análises", en: "Cosmetics, divisions, Server Cup, album and insights", modulos: ["temporada"] },
  { id: "pontos", rotulo: "Pontos, loja e temporadas", en: "Points, shop and seasons", modulos: ["points", "seasons"] },
  { id: "jogos", rotulo: "Eventos, quiz e bingo", en: "Events, quiz and bingo", modulos: ["events", "quiz", "bingo"] },
  { id: "chz", rotulo: "CHZ e carteiras", en: "CHZ and wallets", modulos: ["chz", "wallets"] },
  { id: "servidores", rotulo: "Servidores da liga", en: "League servers", modulos: ["servidores"] },
  { id: "outros", rotulo: "Central, atendimento, ajuda e manutenção", en: "Hub, support, help and maintenance", modulos: ["painel", "tickets", "ajuda", "manutencao"] },
];

const TEXTOS = {
  pt: {
    buscar: "Buscar comando",
    placeholder: "Buscar: pontos, duelo, ticket...",
    quem: "Quem pode usar",
    filtros: { todos: "Todos", membros: "Membros", equipe: "Equipe" },
    contagem: (n: string, total: string) => `${n} de ${total} comandos`,
    equipe: "equipe",
    nada: (busca: string) => `Nenhum comando encontrado para “${busca}”.`,
    rodape: "Opções com “?” são opcionais. Passe o mouse sobre uma opção para ver o que ela faz.",
  },
  en: {
    buscar: "Search commands",
    placeholder: "Search in Portuguese: pontos, duelo, ticket...",
    quem: "Who can use it",
    filtros: { todos: "All", membros: "Members", equipe: "Staff" },
    contagem: (n: string, total: string) => `${n} of ${total} commands`,
    equipe: "staff",
    nada: (busca: string) => `No commands found for “${busca}”.`,
    rodape: "Options marked “?” are optional. Hover over an option to see what it does.",
  },
};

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
  const idioma = useIdioma();
  const t = TEXTOS[idioma];
  const { numero } = formatos(idioma);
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
        <label className="sr-only" htmlFor="busca-cmd">{t.buscar}</label>
        <input
          id="busca-cmd"
          type="search"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder={t.placeholder}
          className="w-full rounded-lg bg-[#0A1C15] px-4 py-2.5 text-[#F2EFE6] ring-1 ring-white/[0.12] placeholder:text-[#8A9A90] focus:outline-none focus:ring-2 focus:ring-[#F7B731] sm:max-w-sm"
        />
        <div role="radiogroup" aria-label={t.quem} className="flex gap-2">
          {(["todos", "membros", "equipe"] as const).map((q) => (
            <button
              key={q}
              type="button"
              role="radio"
              aria-checked={quem === q}
              onClick={() => setQuem(q)}
              className={`rounded-full px-4 py-2 text-sm font-semibold transition ${quem === q ? "bg-[#F7B731] text-[#05110C]" : "text-[#C0CAC3] ring-1 ring-white/[0.12] hover:text-[#F2EFE6]"}`}
            >
              {t.filtros[q]}
            </button>
          ))}
        </div>
        <span className="text-sm text-[#8A9A90] sm:ml-auto" aria-live="polite">
          {t.contagem(numero(filtrados.length), numero(comandos.length))}
        </span>
      </div>

      <div className="mt-8 space-y-10">
        {GRUPOS.map((g) => {
          const lista = filtrados.filter((c) => g.modulos.includes(c.modulo));
          if (!lista.length) return null;
          return (
            <div key={g.id}>
              <h3 className="font-[family-name:var(--fonte-titulo)] text-2xl font-black">{idioma === "en" ? g.en : g.rotulo}</h3>
              <ul className="mt-4 !list-none divide-y divide-white/[0.06] rounded-2xl bg-[#0A1C15] !pl-0 ring-1 ring-white/[0.08]">
                {lista.map((c) => (
                  <li key={c.nome} className="px-5 py-4">
                    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      <code className="font-semibold text-[#F7B731]">/{c.nome}</code>
                      {c.equipe ? <span className="rounded-full px-2 py-0.5 text-xs text-[#C0CAC3] ring-1 ring-white/20">{t.equipe}</span> : null}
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
        {!filtrados.length ? <p className="text-[#C0CAC3]">{t.nada(busca)}</p> : null}
      </div>
      <p className="mt-6 text-xs text-[#8A9A90]">{t.rodape}</p>
    </div>
  );
}
