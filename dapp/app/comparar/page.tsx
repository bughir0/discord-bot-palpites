import type { Metadata } from "next";
import { Pagina, Abertura, Secao, Rosto, NomeMembro } from "@/components/comunidade/Base";
import { carregarComparacao, type ComparacaoBruta } from "@/lib/temporada";
import { Lista, Item, Contador } from "@/components/anim/Anim";
import { formatos, type Idioma } from "@/lib/i18n/idioma";
import { idiomaAtual } from "@/lib/i18n/servidor";

/* Cara a cara entre dois perfis públicos: /comparar?a=slug&b=slug */

export const dynamic = "force-dynamic";

const TEXTOS = {
  pt: {
    metaTitulo: "Comparar · Palpito",
    metaDescricao: "Compare dois membros do Palpito: rodadas em comum, pontos, placares exatos e duelos.",
    primeiro: "Primeiro perfil",
    segundo: "Segundo perfil",
    placeholder: "link ou nome do perfil",
    botao: "Comparar",
    noRanking: (pos: string) => `${pos} no ranking`,
    semPosicao: "sem posição no ranking",
    titulo: "Comparar",
    sub: "Cole o link de dois perfis públicos do Palpito (ou só o final dele, depois de /membro/).",
    erro: "Não achei esses dois perfis públicos. Os dois precisam ter ativado o perfil no site.",
    linhas: [
      "Pontos em palpites",
      "Palpites",
      "Placares exatos",
      "Rodadas vencidas entre os dois",
      "Pontos nas rodadas em comum",
      "Duelos vencidos entre os dois",
    ],
    rodadasVencidas: (total: string, empates: number) => `Rodadas vencidas nas ${total} que os dois jogaram${empates ? `, com ${empates} empate(s)` : ""}.`,
    nenhumaRodada: "Os dois ainda não jogaram nenhuma rodada em comum.",
    iguais: (iguais: string, jogos: string) => ` Palpites iguais em ${iguais} de ${jogos} jogos.`,
    ladoALado: "Lado a lado",
    numero: "Número",
    ultimas: "Últimas rodadas em comum",
  },
  en: {
    metaTitulo: "Compare · Palpito",
    metaDescricao: "Compare two Palpito members: rounds in common, points, exact scores and duels.",
    primeiro: "First profile",
    segundo: "Second profile",
    placeholder: "profile link or name",
    botao: "Compare",
    noRanking: (pos: string) => `${pos} in the standings`,
    semPosicao: "not in the standings",
    titulo: "Compare",
    sub: "Paste the links to two public Palpito profiles (or just the end of each, after /membro/).",
    erro: "Couldn't find those two public profiles. Both need to have turned on their profile on the site.",
    linhas: [
      "Prediction points",
      "Predictions",
      "Exact scores",
      "Rounds won head to head",
      "Points in rounds in common",
      "Duels won head to head",
    ],
    rodadasVencidas: (total: string, empates: number) =>
      `Rounds won out of the ${total} both played${empates ? `, with ${empates} tie${empates === 1 ? "" : "s"}` : ""}.`,
    nenhumaRodada: "These two haven't played any round in common yet.",
    iguais: (iguais: string, jogos: string) => ` Same prediction in ${iguais} of ${jogos} matches.`,
    ladoALado: "Side by side",
    numero: "Stat",
    ultimas: "Latest rounds in common",
  },
};

export async function generateMetadata(): Promise<Metadata> {
  const t = TEXTOS[idiomaAtual()];
  return { title: t.metaTitulo, description: t.metaDescricao };
}

const limpar = (v: string | string[] | undefined) => String(Array.isArray(v) ? v[0] : (v ?? "")).toLowerCase().replace(/^.*\/membro\//, "").replace(/[^a-z0-9-]/g, "").slice(0, 40);

function Formulario({ a, b, erro, idioma }: { a: string; b: string; erro?: string; idioma: Idioma }) {
  const t = TEXTOS[idioma];
  return (
    <form action="/comparar" method="get" className="mt-10 grid max-w-2xl gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
      {(["a", "b"] as const).map((k, i) => (
        <label key={k} className="block">
          <span className="text-sm text-[#C0CAC3]">{i === 0 ? t.primeiro : t.segundo}</span>
          <input
            name={k}
            defaultValue={k === "a" ? a : b}
            required
            placeholder={t.placeholder}
            className="mt-1 w-full rounded-md bg-black/50 px-3 py-2.5 text-[#F2EFE6] ring-1 ring-white/[0.15] placeholder:text-[#8A9A90] focus:outline-none focus:ring-2 focus:ring-[#F7B731]"
          />
        </label>
      ))}
      <button className="rounded-md bg-[#F7B731] px-5 py-2.5 text-sm font-semibold text-[#05110C] transition hover:bg-[#ffc94d]">{t.botao}</button>
      {erro ? <p className="text-sm text-[#E8735F] sm:col-span-3">{erro}</p> : null}
    </form>
  );
}

function Coluna({ p, lado, venceu, idioma }: { p: ComparacaoBruta["a"]; lado: "a" | "b"; venceu: boolean; idioma: Idioma }) {
  const t = TEXTOS[idioma];
  return (
    <div className={`flex flex-col items-center text-center ${lado === "b" ? "sm:items-end sm:text-right" : "sm:items-start sm:text-left"}`}>
      <Rosto p={p} className={`h-20 w-20 text-2xl ${venceu ? "ring-4 ring-[#F7B731]/60" : ""}`} />
      <NomeMembro p={p} className="mt-3 font-[family-name:var(--fonte-titulo)] text-3xl font-black" />
      <p className="mt-1 text-sm text-[#8A9A90]">{p.posicao ? t.noRanking(formatos(idioma).posicao(p.posicao)) : t.semPosicao}</p>
    </div>
  );
}

export default async function CompararPage({ searchParams }: { searchParams: Record<string, string | string[] | undefined> }) {
  const idioma = idiomaAtual();
  const t = TEXTOS[idioma];
  const f = formatos(idioma);
  const a = limpar(searchParams.a);
  const b = limpar(searchParams.b);
  const c = a && b ? await carregarComparacao(a, b) : null;
  if (!c) {
    return (
      <Pagina>
        <Abertura titulo={t.titulo} sub={t.sub}>
          <Formulario a={a} b={b} erro={a && b ? t.erro : undefined} idioma={idioma} />
        </Abertura>
      </Pagina>
    );
  }
  const valores: [number, number][] = [
    [c.a.pontosPalpites, c.b.pontosPalpites],
    [c.a.palpites, c.b.palpites],
    [c.a.exatos, c.b.exatos],
    [c.placar.a, c.placar.b],
    [c.pontosJuntos.a, c.pontosJuntos.b],
    [c.duelos.a, c.duelos.b],
  ];
  const linhas: [string, number, number][] = valores.map(([x, y], i) => [t.linhas[i], x, y]);
  return (
    <Pagina>
      <section className="home-gramado relative overflow-hidden">
        <div aria-hidden="true" className="home-refletor pointer-events-none absolute inset-0" />
        <div className="relative mx-auto max-w-4xl px-5 pb-14 pt-14 sm:px-8 sm:pt-20">
          <div className="grid items-center gap-8 sm:grid-cols-[1fr_auto_1fr]">
            <Coluna p={c.a} lado="a" venceu={c.placar.a > c.placar.b} idioma={idioma} />
            <p className="text-center font-[family-name:var(--fonte-titulo)] text-6xl font-black tabular-nums">
              <Contador valor={c.placar.a} />
              <span className="mx-3 text-[#8A9A90]">x</span>
              <Contador valor={c.placar.b} />
            </p>
            <Coluna p={c.b} lado="b" venceu={c.placar.b > c.placar.a} idioma={idioma} />
          </div>
          <p className="mt-6 text-center text-[#C0CAC3]">
            {c.totalRodadas ? t.rodadasVencidas(f.numero(c.totalRodadas), c.placar.empates) : t.nenhumaRodada}
            {c.jogosEmComum ? t.iguais(f.numero(c.palpitesIguais), f.numero(c.jogosEmComum)) : ""}
          </p>
        </div>
      </section>
      <Secao titulo={t.ladoALado}>
        <table className="mx-auto w-full max-w-3xl text-left">
          <thead className="sr-only">
            <tr>
              <th>{t.numero}</th>
              <th>{c.a.nome}</th>
              <th>{c.b.nome}</th>
            </tr>
          </thead>
          <tbody>
            {linhas.map(([r, x, y]) => (
              <tr key={r} className="border-t border-white/[0.08]">
                <td className={`py-3 text-right font-[family-name:var(--fonte-titulo)] text-2xl font-black tabular-nums ${x > y ? "text-[#F7B731]" : ""}`}><Contador valor={x} /></td>
                <th scope="row" className="px-4 py-3 text-center text-sm font-normal text-[#8A9A90]">{r}</th>
                <td className={`py-3 font-[family-name:var(--fonte-titulo)] text-2xl font-black tabular-nums ${y > x ? "text-[#F7B731]" : ""}`}><Contador valor={y} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </Secao>
      {c.rodadas.length ? (
        <Secao titulo={t.ultimas}>
          <Lista className="flex flex-wrap gap-2">
            {c.rodadas.map((r) => (
              <Item subindo key={r.numero} className="rounded-xl bg-[#0A1C15] px-4 py-3 text-center ring-1 ring-white/[0.08]">
                <p className="text-xs text-[#8A9A90]">{f.rodadaCurta(r.numero)}</p>
                <p className="font-semibold tabular-nums">
                  <span className={r.a > r.b ? "text-[#F7B731]" : ""}>{r.a}</span> x <span className={r.b > r.a ? "text-[#F7B731]" : ""}>{r.b}</span>
                </p>
              </Item>
            ))}
          </Lista>
        </Secao>
      ) : null}
      <section className="mx-auto max-w-6xl px-5 pb-20 sm:px-8">
        <Formulario a={a} b={b} idioma={idioma} />
      </section>
    </Pagina>
  );
}
