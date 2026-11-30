import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Pagina, Abertura, Secao, Rosto, NomeMembro } from "@/components/comunidade/Base";
import { carregarLiga } from "@/lib/temporada";
import { dataCurta, numero } from "@/lib/estatisticas";
import { Lista, Item, Contador } from "@/components/anim/Anim";

/* Ranking de uma liga entre amigos. Só quem tem o código chega aqui (a página não é indexada). */

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: { codigo: string } }): Promise<Metadata> {
  const l = await carregarLiga(params.codigo);
  return {
    title: l ? `${l.nome} · Liga no Palpito` : "Liga não encontrada · Palpito",
    description: l ? `Ranking da liga ${l.nome}: ${l.membros} pessoas palpitando no Brasileirão.` : undefined,
    robots: { index: false, follow: false },
  };
}

export default async function LigaPage({ params }: { params: { codigo: string } }) {
  const l = await carregarLiga(params.codigo);
  if (!l) notFound();
  return (
    <Pagina>
      <Abertura
        titulo={l.nome}
        sub={`Liga com ${l.membros} ${l.membros === 1 ? "pessoa" : "pessoas"}, criada em ${dataCurta(l.criadaEm)}. Contam os mesmos palpites de sempre, a partir da rodada em que a liga nasceu.`}
        lado={
          <div className="rounded-2xl bg-black/50 px-6 py-4 text-center ring-1 ring-white/[0.1]">
            <p className="text-sm text-[#8A9A90]">Código para entrar</p>
            <p className="font-[family-name:var(--fonte-titulo)] text-4xl font-black tracking-widest text-[#F7B731]">{l.codigo}</p>
          </div>
        }
      />
      <Secao titulo="Ranking" sub="Para entrar: Central do Palpito → Ligas → Entrar com código, ou /liga entrar no Discord.">
        <Lista as="ol" className="overflow-hidden rounded-2xl bg-[#0A1C15] ring-1 ring-white/[0.08]">
          {l.ranking.map((r) => (
            <Item key={r.posicao} className="flex items-center gap-3 border-t border-white/[0.06] px-4 py-3 first:border-t-0 sm:gap-4 sm:px-5">
              <span className={`w-7 text-right font-[family-name:var(--fonte-titulo)] text-xl font-black tabular-nums ${r.posicao === 1 ? "text-[#F7B731]" : "text-[#8A9A90]"}`}>
                {r.posicao}
              </span>
              <Rosto p={r.pessoa} className="h-9 w-9 text-sm" />
              <NomeMembro p={r.pessoa} className="min-w-0 flex-1 truncate font-semibold" />
              <span className="hidden text-sm tabular-nums text-[#8A9A90] sm:inline">
                {r.palpites} palpites · {r.exatos} exatos
              </span>
              <span className="shrink-0 text-right font-semibold tabular-nums sm:w-20"><Contador valor={r.pontos} /> pts</span>
            </Item>
          ))}
        </Lista>
      </Secao>
    </Pagina>
  );
}
