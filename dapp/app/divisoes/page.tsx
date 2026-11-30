import type { Metadata } from "next";
import { Pagina, Abertura, Secao, ForaDoAr, Rosto, NomeMembro } from "@/components/comunidade/Base";
import { carregarDivisoes, carregarReis, type LinhaDivisao } from "@/lib/temporada";
import { numero } from "@/lib/estatisticas";
import { Lista, Item, Contador } from "@/components/anim/Anim";

/* Divisões do mês: Séries A, B e C, com acesso e rebaixamento, e os últimos reis da rodada. */

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Divisões · Palpito",
  description: "Séries A, B e C do mês no Palpito: os três primeiros sobem, os três últimos caem.",
};

function Zona({ z }: { z: LinhaDivisao["zona"] }) {
  if (z === "sobe")
    return (
      <span className="inline-flex w-4 shrink-0 items-center gap-1 text-xs font-semibold text-[#2ECC71] sm:w-14">
        <span aria-hidden="true">▲</span>
        <span className="sr-only sm:not-sr-only">sobe</span>
      </span>
    );
  if (z === "cai")
    return (
      <span className="inline-flex w-4 shrink-0 items-center gap-1 text-xs font-semibold text-[#E8735F] sm:w-14">
        <span aria-hidden="true">▼</span>
        <span className="sr-only sm:not-sr-only">cai</span>
      </span>
    );
  return <span className="inline-block w-4 shrink-0 sm:w-14" />;
}

export default async function DivisoesPage() {
  const [d, reis] = await Promise.all([carregarDivisoes(), carregarReis()]);
  if (!d) {
    return (
      <Pagina>
        <ForaDoAr titulo="Divisões fora do ar" texto="O bot não respondeu agora. Tente de novo em alguns minutos." />
      </Pagina>
    );
  }
  return (
    <Pagina>
      <Abertura
        titulo="Divisões"
        sub={`Tabela de ${d.nomeMes}. Contam os pontos de palpite dos jogos do mês. No fim do mês, os três primeiros de cada série sobem e os três últimos caem.`}
      />

      {d.divisoes.map((div) => (
        <Secao
          key={div.divisao}
          titulo={div.nome}
          sub={`${div.tabela.length} ${div.tabela.length === 1 ? "pessoa" : "pessoas"}${div.premio ? ` · o campeão do mês ganha ${numero(div.premio)} pts` : ""}.`}
        >
          {div.tabela.length ? (
            <Lista as="ol" className="overflow-hidden rounded-2xl bg-[#0A1C15] ring-1 ring-white/[0.08]">
              {div.tabela.map((l) => (
                <Item
                  key={l.posicao}
                  className={`flex items-center gap-3 border-t border-white/[0.06] px-4 py-3 first:border-t-0 sm:gap-4 sm:px-5 ${
                    l.zona === "sobe" ? "bg-[#2ECC71]/[0.05]" : l.zona === "cai" ? "bg-[#E8735F]/[0.05]" : ""
                  }`}
                >
                  <span className="w-7 text-right font-[family-name:var(--fonte-titulo)] text-xl font-black tabular-nums text-[#8A9A90]">{l.posicao}</span>
                  <Rosto p={l.pessoa} className="h-9 w-9 text-sm" />
                  <NomeMembro p={l.pessoa} className="min-w-0 flex-1 truncate font-semibold" />
                  <span className="hidden text-sm tabular-nums text-[#8A9A90] sm:inline">
                    {l.exatos ? `${l.exatos} exato${l.exatos === 1 ? "" : "s"}` : ""}
                  </span>
                  <span className="shrink-0 text-right font-semibold tabular-nums sm:w-20">
                    <Contador valor={l.pontos} /> {l.pontos === 1 ? "pt" : "pts"}
                  </span>
                  <Zona z={l.zona} />
                </Item>
              ))}
            </Lista>
          ) : (
            <p className="text-[#C0CAC3]">Ninguém nesta série ainda. Quem palpita pela primeira vez no mês entra na Série C.</p>
          )}
        </Secao>
      ))}

      {reis?.reis.length ? (
        <Secao titulo="Reis da rodada" sub="Quem fez mais pontos de palpite em cada rodada. O rei ganha cargo e coroa até a rodada seguinte.">
          <Lista className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {reis.reis.map((r) => (
              <Item subindo key={r.numero} className="cartao-vivo flex items-center gap-4 rounded-2xl bg-[#0A1C15] p-5 ring-1 ring-white/[0.08]">
                <span className="font-[family-name:var(--fonte-titulo)] text-3xl font-black text-[#F7B731]">{r.numero}ª</span>
                <div className="min-w-0 flex-1">
                  {r.pessoas.map((p, i) => (
                    <NomeMembro key={i} p={p} className="block truncate font-semibold" />
                  ))}
                  <span className="text-sm text-[#8A9A90]">{numero(r.pontos)} pts na rodada</span>
                </div>
              </Item>
            ))}
          </Lista>
        </Secao>
      ) : null}

      <section className="mx-auto max-w-6xl px-5 pb-20 sm:px-8">
        <p className="text-sm text-[#8A9A90]">
          No Discord: <code className="text-[#F2EFE6]">/divisao</code> ou o botão Divisões da Central do Palpito.
        </p>
      </section>
    </Pagina>
  );
}
