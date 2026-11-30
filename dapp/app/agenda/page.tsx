import type { Metadata } from "next";
import { Escudo } from "@/components/home/Escudo";
import { Pagina, Abertura, ForaDoAr } from "@/components/comunidade/Base";
import { Calendario } from "@/components/comunidade/Calendario";
import { carregarAgenda, chaveDiaBR, type ItemAgenda } from "@/lib/comunidade";
import { formatos, type Idioma } from "@/lib/i18n/idioma";
import { idiomaAtual } from "@/lib/i18n/servidor";
import { doBot } from "@/lib/i18n/bot";

/* Agenda: próximos jogos da rodada, sorteios do bingo e fim da temporada, com botão para a agenda do celular. */

export const dynamic = "force-dynamic";

const TEXTOS = {
  pt: {
    metaTitulo: "Agenda · Palpito",
    metaDescricao: "Próximos jogos da rodada, sorteios do bingo e fim da temporada. Coloque na sua agenda para não perder o prazo dos palpites.",
    rotulo: { jogo: "Jogo", bingo: "Bingo", temporada: "Temporada" } as Record<ItemAgenda["tipo"], string>,
    foraTitulo: "Agenda fora do ar",
    foraTexto: "O bot não respondeu agora. Tente de novo em alguns minutos.",
    titulo: "Agenda",
    sub: "Os palpites de cada jogo fecham no apito inicial. Coloque os jogos na sua agenda e receba um aviso 30 minutos antes.",
    discordAntes: "Prefere aviso no Discord? Use ",
    discordDepois: " e o bot manda uma DM quando faltar pouco para um jogo sem palpite seu.",
    vazio: "Nada marcado por enquanto. A próxima rodada aparece aqui assim que o bot abrir os palpites.",
  },
  en: {
    metaTitulo: "Schedule · Palpito",
    metaDescricao: "Upcoming round matches, bingo draws and the end of the season. Add them to your calendar so you never miss a prediction deadline.",
    rotulo: { jogo: "Match", bingo: "Bingo", temporada: "Season" } as Record<ItemAgenda["tipo"], string>,
    foraTitulo: "Schedule unavailable",
    foraTexto: "The bot didn't respond just now. Try again in a few minutes.",
    titulo: "Schedule",
    sub: "Predictions for each match close at kickoff. Add the matches to your calendar and get a reminder 30 minutes before.",
    discordAntes: "Prefer a reminder on Discord? Use ",
    discordDepois: " and the bot will DM you shortly before a match you haven't predicted yet.",
    vazio: "Nothing scheduled for now. The next round shows up here as soon as the bot opens predictions.",
  },
};

export async function generateMetadata(): Promise<Metadata> {
  const t = TEXTOS[idiomaAtual()];
  return { title: t.metaTitulo, description: t.metaDescricao };
}

export default async function AgendaPage() {
  const idioma: Idioma = idiomaAtual();
  const t = TEXTOS[idioma];
  const f = formatos(idioma);
  const d = await carregarAgenda();
  if (!d) {
    return (
      <Pagina>
        <ForaDoAr titulo={t.foraTitulo} texto={t.foraTexto} />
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
      <Abertura titulo={t.titulo} sub={t.sub}>
        <p className="mt-6 max-w-xl text-sm text-[#8A9A90]">
          {t.discordAntes}
          <code className="text-[#F2EFE6]">/preferencias lembretes:True</code>
          {t.discordDepois}
        </p>
      </Abertura>

      <section className="mx-auto max-w-4xl px-5 py-14 sm:px-8">
        {dias.size ? (
          <div className="space-y-12">
            {[...dias.entries()].map(([k, itens]) => (
              <div key={k}>
                <h2 className="font-[family-name:var(--fonte-titulo)] text-3xl font-black first-letter:uppercase">{f.diaLongo(itens[0].inicio)}</h2>
                <ul className="mt-5 divide-y divide-white/[0.06] rounded-2xl bg-[#0A1C15] ring-1 ring-white/[0.08]">
                  {itens.map((i) => (
                    <li key={i.titulo + i.inicio} className="flex flex-col gap-4 px-5 py-4 sm:flex-row sm:items-center">
                      <time
                        dateTime={i.inicio}
                        className={`${idioma === "en" ? "w-28" : "w-14"} shrink-0 font-[family-name:var(--fonte-titulo)] text-2xl font-black tabular-nums text-[#F7B731]`}
                      >
                        {f.hora(i.inicio)}
                      </time>
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        {i.tipo === "jogo" && i.escudos ? (
                          <span className="flex shrink-0 -space-x-2">
                            <Escudo nome={i.titulo.split(" x ")[0] ?? ""} url={i.escudos[0] ?? null} className="h-8 w-8" />
                            <Escudo nome={i.titulo.split(" x ")[1] ?? ""} url={i.escudos[1] ?? null} className="h-8 w-8" />
                          </span>
                        ) : null}
                        <div className="min-w-0">
                          <p className="truncate font-semibold">{doBot(i.titulo, idioma)}</p>
                          <p className="truncate text-sm text-[#8A9A90]">
                            {t.rotulo[i.tipo]} · {doBot(i.detalhe, idioma)}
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
          <p className="rounded-2xl bg-[#0A1C15] p-8 text-center text-[#C0CAC3] ring-1 ring-white/[0.08]">{t.vazio}</p>
        )}
      </section>
    </Pagina>
  );
}
