import type { Metadata } from "next";
import { Led } from "@/components/home/Led";
import { Escudo } from "@/components/home/Escudo";
import { Pagina, Abertura, Secao, ForaDoAr, Rosto, NomeMembro } from "@/components/comunidade/Base";
import { AutoAtualizar } from "@/components/comunidade/AutoAtualizar";
import { carregarRodada, horaBR, type Jogo } from "@/lib/comunidade";
import { numero } from "@/lib/estatisticas";

/* Rodada ao vivo: placar de cada jogo, o que a comunidade palpitou e quem lidera a rodada. */

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Rodada ao vivo · Palpito",
  description: "Os jogos da rodada, o que a comunidade palpitou em cada um e quem está liderando.",
};

const STATUS: Record<string, string> = { aberta: "Palpites abertos", fechada: "Palpites fechados, jogos em andamento", finalizada: "Rodada encerrada" };

export default async function RodadaPage() {
  const d = await carregarRodada();
  const r = d?.rodada;
  if (!d || !r) {
    return (
      <Pagina>
        <ForaDoAr titulo="Rodada fora do ar" texto="O bot não respondeu agora ou ainda não há rodada aberta. Tente de novo em alguns minutos." />
      </Pagina>
    );
  }
  const terminados = r.jogos.filter((j) => j.terminou).length;
  const aoVivo = r.jogos.some((j) => j.status === "andamento");
  return (
    <Pagina>
      {r.status !== "finalizada" ? <AutoAtualizar segundos={aoVivo ? 45 : 120} /> : null}
      <Abertura
        titulo={`${r.numero}ª rodada`}
        sub={
          <>
            {STATUS[r.status] ?? r.status}. {numero(r.participantes)} {r.participantes === 1 ? "pessoa palpitou" : "pessoas palpitaram"}.
            {r.status === "aberta" ? " Ainda dá tempo nos jogos que não começaram." : ""}
          </>
        }
        lado={
          <div className="rounded-2xl bg-black/50 px-6 py-5 ring-1 ring-white/[0.1]">
            <Led texto={`${terminados}-${r.jogos.length}`} acender cor="#F7B731" rotulo={`${terminados} de ${r.jogos.length} jogos encerrados`} className="h-12 w-auto" />
            <p className="mt-3 text-sm text-[#C0CAC3]">jogos encerrados</p>
          </div>
        }
      >
        {r.status === "aberta" ? (
          <a href="/palpites" className="mt-8 inline-block rounded-md bg-[#F7B731] px-5 py-2.5 text-sm font-semibold text-[#05110C] transition hover:bg-[#ffc94d]">
            Fazer meus palpites
          </a>
        ) : null}
      </Abertura>

      <section className="mx-auto grid max-w-6xl gap-10 px-5 py-14 sm:px-8 lg:grid-cols-[1fr_20rem] lg:items-start">
        <div>
          <h2 className="font-[family-name:var(--fonte-titulo)] text-3xl font-black">Jogos e o que a comunidade acha</h2>
          <p className="mt-2 text-sm text-[#8A9A90]">A barra mostra a divisão dos palpites: vitória do mandante, empate e vitória do visitante.</p>
          <ul className="mt-8 space-y-4">
            {r.jogos.map((j) => (
              <CartaoJogo key={j.partidaId} j={j} />
            ))}
          </ul>
        </div>
        <aside className="lg:sticky lg:top-24">
          <h2 className="font-[family-name:var(--fonte-titulo)] text-3xl font-black">Líderes da rodada</h2>
          {r.lideres.length ? (
            <ol className="mt-6 divide-y divide-white/[0.06] rounded-2xl bg-[#0A1C15] ring-1 ring-white/[0.08]">
              {r.lideres.map((p, i) => (
                <li key={`${i}-${p.nome}`} className="flex items-center gap-3 px-4 py-3">
                  <span className={`w-5 text-right text-sm tabular-nums ${i === 0 ? "font-bold text-[#F7B731]" : "text-[#8A9A90]"}`}>{i + 1}</span>
                  <Rosto p={p} className="h-8 w-8 text-sm" />
                  <NomeMembro p={p} className="min-w-0 flex-1 truncate font-medium" />
                  <span className="shrink-0 text-sm font-semibold tabular-nums">{p.pontos} pts</span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-6 rounded-2xl bg-[#0A1C15] p-6 text-sm text-[#C0CAC3] ring-1 ring-white/[0.08]">
              Ninguém pontuou ainda. A tabela aparece quando o primeiro jogo terminar.
            </p>
          )}
          <p className="mt-4 text-xs text-[#8A9A90]">
            Atualizado às {horaBR(d.geradoEm)}. No Discord, <code className="text-[#F2EFE6]">/tendencia</code> mostra o mesmo resumo.
          </p>
        </aside>
      </section>
    </Pagina>
  );
}

function rotuloTime(t: Jogo["mandante"]) {
  return t.sigla && t.sigla !== "—" ? t.sigla : t.nome;
}

function CartaoJogo({ j }: { j: Jogo }) {
  const aoVivo = j.status === "andamento";
  const certos = j.terminou && j.palpites && j.acertaramVencedor != null ? Math.round((j.acertaramVencedor / j.palpites) * 100) : null;
  return (
    <li className="rounded-2xl bg-[#0A1C15] p-5 ring-1 ring-white/[0.08] sm:p-6">
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Escudo nome={j.mandante.nome} url={j.mandante.escudo} className="h-9 w-9" />
          <span className="truncate font-semibold"><span className="sm:hidden">{rotuloTime(j.mandante)}</span><span className="hidden sm:inline">{j.mandante.nome}</span></span>
        </div>
        <div className="text-center">
          {j.placar && (j.terminou || aoVivo) ? (
            <span className="font-[family-name:var(--fonte-titulo)] text-3xl font-black tabular-nums">
              {j.placar[0]} <span className="text-[#8A9A90]">x</span> {j.placar[1]}
            </span>
          ) : (
            <span className="text-sm text-[#C0CAC3]">{j.inicio ? horaBR(j.inicio) : "a definir"}</span>
          )}
          <span className={`mt-1 block text-xs ${aoVivo ? "font-semibold text-[#F7B731]" : "text-[#8A9A90]"}`}>
            {aoVivo ? "ao vivo" : j.terminou ? "encerrado" : j.inicio ? new Date(j.inicio).toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit", timeZone: "America/Sao_Paulo" }) : ""}
          </span>
        </div>
        <div className="flex min-w-0 items-center justify-end gap-3">
          <span className="truncate text-right font-semibold"><span className="sm:hidden">{rotuloTime(j.visitante)}</span><span className="hidden sm:inline">{j.visitante.nome}</span></span>
          <Escudo nome={j.visitante.nome} url={j.visitante.escudo} className="h-9 w-9" />
        </div>
      </div>

      {j.palpites ? (
        <>
          <Divisao j={j} />
          <p className="mt-3 text-sm text-[#C0CAC3]">
            {j.placarComum ? (
              <>
                Placar mais palpitado: <strong className="text-[#F2EFE6]">{j.placarComum.placar.join(" x ")}</strong> ({j.placarComum.vezes}{" "}
                {j.placarComum.vezes === 1 ? "pessoa" : "pessoas"})
              </>
            ) : null}
            {j.terminou ? (
              <>
                {" · "}
                {j.exatos ? <strong className="text-[#F7B731]">{j.exatos === 1 ? "1 pessoa cravou" : `${j.exatos} cravaram`}</strong> : "ninguém cravou"}
                {certos != null ? `, ${certos}% acertaram o resultado` : ""}
              </>
            ) : null}
          </p>
        </>
      ) : (
        <p className="mt-4 text-sm text-[#8A9A90]">Ninguém palpitou neste jogo ainda.</p>
      )}
    </li>
  );
}

/** Barra dividida em três: mandante (âmbar), empate (cinza) e visitante (giz). */
function Divisao({ j }: { j: Jogo }) {
  const partes = [
    { rotulo: rotuloTime(j.mandante), pct: j.mandantePct, cor: "#F7B731" },
    { rotulo: "Empate", pct: j.empatePct, cor: "#5C6B63" },
    { rotulo: rotuloTime(j.visitante), pct: j.visitantePct, cor: "#F2EFE6" },
  ];
  return (
    <div className="mt-5">
      <div
        className="flex h-2.5 gap-[2px] overflow-hidden rounded-full"
        role="img"
        aria-label={`Palpites: ${partes.map((p) => `${p.rotulo} ${p.pct}%`).join(", ")}, de ${j.palpites} palpites`}
      >
        {partes.filter((p) => p.pct > 0).map((p) => (
          <span key={p.rotulo} className="h-full first:rounded-l-full last:rounded-r-full" style={{ width: `${p.pct}%`, backgroundColor: p.cor }} />
        ))}
      </div>
      <div className="mt-2 flex justify-between text-xs text-[#C0CAC3]">
        {partes.map((p) => (
          <span key={p.rotulo} className="flex items-center gap-1.5">
            <span aria-hidden="true" className="h-2 w-2 rounded-full" style={{ backgroundColor: p.cor }} />
            {p.rotulo} <span className="tabular-nums text-[#F2EFE6]">{p.pct}%</span>
          </span>
        ))}
      </div>
    </div>
  );
}
