import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Pagina, Abertura, Secao, Rosto, NomeMembro } from "@/components/comunidade/Base";
import { carregarLiga } from "@/lib/temporada";
import { Lista, Item, Contador } from "@/components/anim/Anim";
import { formatos } from "@/lib/i18n/idioma";
import { idiomaAtual } from "@/lib/i18n/servidor";

/* Ranking de uma liga entre amigos. Só quem tem o código chega aqui (a página não é indexada). */

export const dynamic = "force-dynamic";

const TEXTOS = {
  pt: {
    metaTitulo: (nome: string) => `${nome} · Liga no Palpito`,
    naoEncontrada: "Liga não encontrada · Palpito",
    metaDescricao: (nome: string, membros: number) => `Ranking da liga ${nome}: ${membros} pessoas palpitando no Brasileirão.`,
    sub: (membros: string, um: boolean, data: string) =>
      `Liga com ${membros} ${um ? "pessoa" : "pessoas"}, criada em ${data}. Contam os mesmos palpites de sempre, a partir da rodada em que a liga nasceu.`,
    codigo: "Código para entrar",
    ranking: "Ranking",
    rankingSub: "Para entrar: Central do Palpito → Ligas → Entrar com código, ou /liga entrar no Discord.",
    linha: (palpites: number, exatos: number) => `${palpites} palpites · ${exatos} exatos`,
  },
  en: {
    metaTitulo: (nome: string) => `${nome} · League on Palpito`,
    naoEncontrada: "League not found · Palpito",
    metaDescricao: (nome: string, membros: number) => `${nome} league standings: ${membros} people predicting the Brasileirão.`,
    sub: (membros: string, um: boolean, data: string) =>
      `League with ${membros} ${um ? "person" : "people"}, created on ${data}. Your usual predictions count, starting from the round the league was created.`,
    codigo: "Code to join",
    ranking: "Standings",
    rankingSub: "To join: Palpito hub → Ligas → Entrar com código, or /liga entrar on Discord.",
    linha: (palpites: number, exatos: number) =>
      `${palpites} prediction${palpites === 1 ? "" : "s"} · ${exatos} exact score${exatos === 1 ? "" : "s"}`,
  },
};

export async function generateMetadata({ params }: { params: { codigo: string } }): Promise<Metadata> {
  const t = TEXTOS[idiomaAtual()];
  const l = await carregarLiga(params.codigo);
  return {
    title: l ? t.metaTitulo(l.nome) : t.naoEncontrada,
    description: l ? t.metaDescricao(l.nome, l.membros) : undefined,
    robots: { index: false, follow: false },
  };
}

export default async function LigaPage({ params }: { params: { codigo: string } }) {
  const idioma = idiomaAtual();
  const t = TEXTOS[idioma];
  const f = formatos(idioma);
  const l = await carregarLiga(params.codigo);
  if (!l) notFound();
  return (
    <Pagina>
      <Abertura
        titulo={l.nome}
        sub={t.sub(f.numero(l.membros), l.membros === 1, f.dataCurta(l.criadaEm))}
        lado={
          <div className="rounded-2xl bg-black/50 px-6 py-4 text-center ring-1 ring-white/[0.1]">
            <p className="text-sm text-[#8A9A90]">{t.codigo}</p>
            <p className="font-[family-name:var(--fonte-titulo)] text-4xl font-black tracking-widest text-[#F7B731]">{l.codigo}</p>
          </div>
        }
      />
      <Secao titulo={t.ranking} sub={t.rankingSub}>
        <Lista as="ol" className="overflow-hidden rounded-2xl bg-[#0A1C15] ring-1 ring-white/[0.08]">
          {l.ranking.map((r) => (
            <Item key={r.posicao} className="flex items-center gap-3 border-t border-white/[0.06] px-4 py-3 first:border-t-0 sm:gap-4 sm:px-5">
              <span className={`w-7 text-right font-[family-name:var(--fonte-titulo)] text-xl font-black tabular-nums ${r.posicao === 1 ? "text-[#F7B731]" : "text-[#8A9A90]"}`}>
                {r.posicao}
              </span>
              <Rosto p={r.pessoa} className="h-9 w-9 text-sm" />
              <NomeMembro p={r.pessoa} className="min-w-0 flex-1 truncate font-semibold" />
              <span className="hidden text-sm tabular-nums text-[#8A9A90] sm:inline">{t.linha(r.palpites, r.exatos)}</span>
              <span className="shrink-0 text-right font-semibold tabular-nums sm:w-20"><Contador valor={r.pontos} /> pts</span>
            </Item>
          ))}
        </Lista>
      </Secao>
    </Pagina>
  );
}
