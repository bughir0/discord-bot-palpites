import type { Metadata } from "next";
import { Escudo } from "@/components/home/Escudo";
import { Pagina, Abertura, ForaDoAr } from "@/components/comunidade/Base";
import { Calendario } from "@/components/comunidade/Calendario";
import { carregarAgenda, chaveDiaBR, diaBR, horaBR, type ItemAgenda } from "@/lib/comunidade";

/* Agenda: próximos jogos da rodada, sorteios do bingo e fim da temporada, com botão para a agenda do celular. */

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Agenda · Palpito",
  description: "Próximos jogos da rodada, sorteios do bingo e fim da temporada. Coloque na sua agenda para não perder o prazo dos palpites.",
};

const ROTULO: Record<ItemAgenda["tipo"], string> = { jogo: "Jogo", bingo: "Bingo", temporada: "Temporada" };

export default async function AgendaPage() {
  const d = await carregarAgenda();
  if (!d) {
    return (
      <Pagina>
        <ForaDoAr titulo="Agenda fora do ar" texto="O bot não respondeu agora. Tente de novo em alguns minutos." />
      </Pagina>
    );
  }
  const dias = new Map<string, ItemAgenda[]>();
  for (const i of d.itens) {
    const k = chaveDiaBR(i.inicio);
    dias.set(k, [...(dias.get(k) ?? []), i]);
  }
  return (
    <Pagina>
      <Abertura
        titulo="Agenda"
        sub="Os palpites de cada jogo fecham no apito inicial. Coloque os jogos na sua agenda e receba um aviso 30 minutos antes."
      >
        <p className="mt-6 max-w-xl text-sm text-[#8A9A90]">
          Prefere aviso no Discord? Use <code className="text-[#F2EFE6]">/preferencias lembretes:True</code> e o bot manda uma DM quando faltar pouco para um jogo sem palpite seu.
        </p>
      </Abertura>

      <section className="mx-auto max-w-4xl px-5 py-14 sm:px-8">
        {dias.size ? (
          <div className="space-y-12">
            {[...dias.entries()].map(([k, itens]) => (
              <div key={k}>
                <h2 className="font-[family-name:var(--fonte-titulo)] text-3xl font-black first-letter:uppercase">{diaBR(itens[0].inicio)}</h2>
                <ul className="mt-5 divide-y divide-white/[0.06] rounded-2xl bg-[#0A1C15] ring-1 ring-white/[0.08]">
                  {itens.map((i) => (
                    <li key={i.titulo + i.inicio} className="flex flex-col gap-4 px-5 py-4 sm:flex-row sm:items-center">
                      <time dateTime={i.inicio} className="w-14 shrink-0 font-[family-name:var(--fonte-titulo)] text-2xl font-black tabular-nums text-[#F7B731]">
                        {horaBR(i.inicio)}
                      </time>
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        {i.tipo === "jogo" && i.escudos ? (
                          <span className="flex shrink-0 -space-x-2">
                            <Escudo nome={i.titulo.split(" x ")[0] ?? ""} url={i.escudos[0] ?? null} className="h-8 w-8" />
                            <Escudo nome={i.titulo.split(" x ")[1] ?? ""} url={i.escudos[1] ?? null} className="h-8 w-8" />
                          </span>
                        ) : null}
                        <div className="min-w-0">
                          <p className="truncate font-semibold">{i.titulo}</p>
                          <p className="truncate text-sm text-[#8A9A90]">
                            {ROTULO[i.tipo]} · {i.detalhe}
                          </p>
                        </div>
                      </div>
                      <Calendario item={i} />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        ) : (
          <p className="rounded-2xl bg-[#0A1C15] p-8 text-center text-[#C0CAC3] ring-1 ring-white/[0.08]">
            Nada marcado por enquanto. A próxima rodada aparece aqui assim que o bot abrir os palpites.
          </p>
        )}
      </section>
    </Pagina>
  );
}
