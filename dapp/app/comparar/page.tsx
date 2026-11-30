import type { Metadata } from "next";
import { Pagina, Abertura, Secao, Rosto, NomeMembro } from "@/components/comunidade/Base";
import { carregarComparacao, type ComparacaoBruta } from "@/lib/temporada";
import { numero } from "@/lib/estatisticas";
import { Lista, Item, Contador } from "@/components/anim/Anim";

/* Cara a cara entre dois perfis públicos: /comparar?a=slug&b=slug */

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Comparar · Palpito",
  description: "Compare dois membros do Palpito: rodadas em comum, pontos, placares exatos e duelos.",
};

const limpar = (v: string | string[] | undefined) => String(Array.isArray(v) ? v[0] : (v ?? "")).toLowerCase().replace(/^.*\/membro\//, "").replace(/[^a-z0-9-]/g, "").slice(0, 40);

function Formulario({ a, b, erro }: { a: string; b: string; erro?: string }) {
  return (
    <form action="/comparar" method="get" className="mt-10 grid max-w-2xl gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
      {(["a", "b"] as const).map((k, i) => (
        <label key={k} className="block">
          <span className="text-sm text-[#C0CAC3]">{i === 0 ? "Primeiro perfil" : "Segundo perfil"}</span>
          <input
            name={k}
            defaultValue={k === "a" ? a : b}
            required
            placeholder="link ou nome do perfil"
            className="mt-1 w-full rounded-md bg-black/50 px-3 py-2.5 text-[#F2EFE6] ring-1 ring-white/[0.15] placeholder:text-[#8A9A90] focus:outline-none focus:ring-2 focus:ring-[#F7B731]"
          />
        </label>
      ))}
      <button className="rounded-md bg-[#F7B731] px-5 py-2.5 text-sm font-semibold text-[#05110C] transition hover:bg-[#ffc94d]">Comparar</button>
      {erro ? <p className="text-sm text-[#E8735F] sm:col-span-3">{erro}</p> : null}
    </form>
  );
}

function Coluna({ p, lado, venceu }: { p: ComparacaoBruta["a"]; lado: "a" | "b"; venceu: boolean }) {
  return (
    <div className={`flex flex-col items-center text-center ${lado === "b" ? "sm:items-end sm:text-right" : "sm:items-start sm:text-left"}`}>
      <Rosto p={p} className={`h-20 w-20 text-2xl ${venceu ? "ring-4 ring-[#F7B731]/60" : ""}`} />
      <NomeMembro p={p} className="mt-3 font-[family-name:var(--fonte-titulo)] text-3xl font-black" />
      <p className="mt-1 text-sm text-[#8A9A90]">{p.posicao ? `${p.posicao}º no ranking` : "sem posição no ranking"}</p>
    </div>
  );
}

export default async function CompararPage({ searchParams }: { searchParams: Record<string, string | string[] | undefined> }) {
  const a = limpar(searchParams.a);
  const b = limpar(searchParams.b);
  const c = a && b ? await carregarComparacao(a, b) : null;
  if (!c) {
    return (
      <Pagina>
        <Abertura titulo="Comparar" sub="Cole o link de dois perfis públicos do Palpito (ou só o final dele, depois de /membro/).">
          <Formulario a={a} b={b} erro={a && b ? "Não achei esses dois perfis públicos. Os dois precisam ter ativado o perfil no site." : undefined} />
        </Abertura>
      </Pagina>
    );
  }
  const linhas: [string, number, number][] = [
    ["Pontos em palpites", c.a.pontosPalpites, c.b.pontosPalpites],
    ["Palpites", c.a.palpites, c.b.palpites],
    ["Placares exatos", c.a.exatos, c.b.exatos],
    ["Rodadas vencidas entre os dois", c.placar.a, c.placar.b],
    ["Pontos nas rodadas em comum", c.pontosJuntos.a, c.pontosJuntos.b],
    ["Duelos vencidos entre os dois", c.duelos.a, c.duelos.b],
  ];
  return (
    <Pagina>
      <section className="home-gramado relative overflow-hidden">
        <div aria-hidden="true" className="home-refletor pointer-events-none absolute inset-0" />
        <div className="relative mx-auto max-w-4xl px-5 pb-14 pt-14 sm:px-8 sm:pt-20">
          <div className="grid items-center gap-8 sm:grid-cols-[1fr_auto_1fr]">
            <Coluna p={c.a} lado="a" venceu={c.placar.a > c.placar.b} />
            <p className="text-center font-[family-name:var(--fonte-titulo)] text-6xl font-black tabular-nums">
              <Contador valor={c.placar.a} />
              <span className="mx-3 text-[#8A9A90]">x</span>
              <Contador valor={c.placar.b} />
            </p>
            <Coluna p={c.b} lado="b" venceu={c.placar.b > c.placar.a} />
          </div>
          <p className="mt-6 text-center text-[#C0CAC3]">
            {c.totalRodadas
              ? `Rodadas vencidas nas ${c.totalRodadas} que os dois jogaram${c.placar.empates ? `, com ${c.placar.empates} empate(s)` : ""}.`
              : "Os dois ainda não jogaram nenhuma rodada em comum."}
            {c.jogosEmComum ? ` Palpites iguais em ${c.palpitesIguais} de ${c.jogosEmComum} jogos.` : ""}
          </p>
        </div>
      </section>
      <Secao titulo="Lado a lado">
        <table className="mx-auto w-full max-w-3xl text-left">
          <thead className="sr-only">
            <tr>
              <th>Número</th>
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
        <Secao titulo="Últimas rodadas em comum">
          <Lista className="flex flex-wrap gap-2">
            {c.rodadas.map((r) => (
              <Item subindo key={r.numero} className="rounded-xl bg-[#0A1C15] px-4 py-3 text-center ring-1 ring-white/[0.08]">
                <p className="text-xs text-[#8A9A90]">{r.numero}ª</p>
                <p className="font-semibold tabular-nums">
                  <span className={r.a > r.b ? "text-[#F7B731]" : ""}>{r.a}</span> x <span className={r.b > r.a ? "text-[#F7B731]" : ""}>{r.b}</span>
                </p>
              </Item>
            ))}
          </Lista>
        </Secao>
      ) : null}
      <section className="mx-auto max-w-6xl px-5 pb-20 sm:px-8">
        <Formulario a={a} b={b} />
      </section>
    </Pagina>
  );
}
