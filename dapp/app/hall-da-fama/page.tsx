import type { Metadata } from "next";
import { Pagina, Abertura, Secao, ForaDoAr, Rosto, NomeMembro } from "@/components/comunidade/Base";
import { carregarHall, nomeTemporada } from "@/lib/comunidade";
import { dataCurta, numero } from "@/lib/estatisticas";
import { Lista, Item, Subir } from "@/components/anim/Anim";

/* Hall da fama: pódio de cada temporada encerrada e os recordes da comunidade. */

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Hall da fama · Palpito",
  description: "Campeões de cada temporada e os recordes da comunidade do Palpito.",
};

const ORDEM = [1, 0, 2];
const ALTURA = ["h-24", "h-16", "h-12"];

export default async function HallPage() {
  const d = await carregarHall();
  if (!d) {
    return (
      <Pagina>
        <ForaDoAr titulo="Hall da fama fora do ar" texto="O bot não respondeu agora. Tente de novo em alguns minutos." />
      </Pagina>
    );
  }
  return (
    <Pagina>
      <Abertura titulo="Hall da fama" sub="Quem terminou cada temporada no pódio e os recordes que ainda ninguém bateu." />

      <Secao titulo="Recordes" sub="As marcas mais altas desde que o Palpito começou a contar.">
        {d.recordes.length ? (
          <Lista className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {d.recordes.map((r) => (
              <Item subindo key={r.titulo} className="cartao-vivo flex flex-col rounded-2xl bg-[#0A1C15] p-6 ring-1 ring-white/[0.08]">
                <h3 className="text-sm text-[#8A9A90]">{r.titulo}</h3>
                <p className="mt-2 font-[family-name:var(--fonte-titulo)] text-4xl font-black text-[#F7B731]">{r.valor}</p>
                <div className="mt-auto flex items-center gap-3 pt-6">
                  <Rosto p={r} />
                  <div className="min-w-0">
                    <NomeMembro p={r} className="block truncate font-semibold" />
                    <span className="block truncate text-xs text-[#8A9A90]">{r.detalhe}</span>
                  </div>
                </div>
              </Item>
            ))}
          </Lista>
        ) : (
          <p className="text-[#C0CAC3]">Ainda não há recordes.</p>
        )}
      </Secao>

      <Secao titulo="Campeões por temporada" sub="Os três primeiros em pontos quando cada temporada fechou.">
        {d.temporadas.length ? (
          <div className="grid gap-6 md:grid-cols-2">
            {d.temporadas.map((t) => (
              <article key={t.numero} className="rounded-2xl bg-[#0A1C15] p-6 ring-1 ring-white/[0.08]">
                <header className="flex items-baseline justify-between gap-4">
                  <h3 className="font-[family-name:var(--fonte-titulo)] text-2xl font-black">{nomeTemporada(t.numero)}</h3>
                  <span className="text-sm text-[#8A9A90]">encerrada em {dataCurta(t.fim)}</span>
                </header>
                <ol className="mt-8 grid grid-cols-3 items-end gap-3" aria-label={`Pódio da ${nomeTemporada(t.numero)}`}>
                  {ORDEM.map((i) => {
                    const p = t.top[i];
                    if (!p) return <li key={i} aria-hidden="true" />;
                    return (
                      <li key={i} className="flex min-w-0 flex-col items-center text-center">
                        <Rosto p={p} className={i === 0 ? "h-16 w-16 text-xl" : "h-12 w-12 text-base"} />
                        <NomeMembro p={p} className="mt-2 w-full truncate text-sm font-semibold" />
                        <span className="text-xs text-[#C0CAC3]">{numero(p.pontos)} pts</span>
                        <Subir
                          atraso={i === 0 ? 0.35 : i === 1 ? 0.15 : 0.25}
                          className={`mt-3 flex w-full items-start justify-center rounded-t-lg pt-2 font-[family-name:var(--fonte-titulo)] text-2xl font-black ${ALTURA[i]} ${
                            i === 0 ? "bg-[#F7B731] text-[#05110C]" : "bg-[#122C21] text-[#C0CAC3]"
                          }`}
                        >
                          <span className="sr-only">{i + 1}º lugar</span>
                          <span aria-hidden="true">{i + 1}</span>
                        </Subir>
                      </li>
                    );
                  })}
                </ol>
              </article>
            ))}
          </div>
        ) : (
          <p className="text-[#C0CAC3]">Nenhuma temporada terminou ainda. O primeiro pódio aparece aqui quando a atual fechar.</p>
        )}
      </Secao>
    </Pagina>
  );
}
