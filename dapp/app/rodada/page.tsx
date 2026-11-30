import type { Metadata } from "next";
import { Led } from "@/components/home/Led";
import { Escudo } from "@/components/home/Escudo";
import { Pagina, Abertura, ForaDoAr, Rosto, NomeMembro } from "@/components/comunidade/Base";
import { AutoAtualizar } from "@/components/comunidade/AutoAtualizar";
import { carregarRodada, type Jogo } from "@/lib/comunidade";
import { formatos, type Formatos, type Idioma } from "@/lib/i18n/idioma";
import { idiomaAtual } from "@/lib/i18n/servidor";

/* Rodada ao vivo: placar de cada jogo, o que a comunidade palpitou e quem lidera a rodada. */

export const dynamic = "force-dynamic";

const TEXTOS = {
  pt: {
    metaTitulo: "Rodada ao vivo · Palpito",
    metaDescricao: "Os jogos da rodada, o que a comunidade palpitou em cada um e quem está liderando.",
    status: { aberta: "Palpites abertos", fechada: "Palpites fechados, jogos em andamento", finalizada: "Rodada encerrada" } as Record<string, string>,
    foraTitulo: "Rodada fora do ar",
    foraTexto: "O bot não respondeu agora ou ainda não há rodada aberta. Tente de novo em alguns minutos.",
    palpitaram: (n: number, f: Formatos) => `${f.numero(n)} ${n === 1 ? "pessoa palpitou" : "pessoas palpitaram"}.`,
    aindaDa: " Ainda dá tempo nos jogos que não começaram.",
    encerradosRotulo: (t: number, n: number) => `${t} de ${n} jogos encerrados`,
    jogosEncerrados: "jogos encerrados",
    fazer: "Fazer meus palpites",
    jogosTitulo: "Jogos e o que a comunidade acha",
    jogosSub: "A barra mostra a divisão dos palpites: vitória do mandante, empate e vitória do visitante.",
    lideres: "Líderes da rodada",
    ninguemPontuou: "Ninguém pontuou ainda. A tabela aparece quando o primeiro jogo terminar.",
    atualizado: "Atualizado às",
    noDiscord: ". No Discord, ",
    mesmoResumo: " mostra o mesmo resumo.",
    aDefinir: "a definir",
    aoVivo: "ao vivo",
    encerrado: "encerrado",
    maisPalpitado: "Placar mais palpitado: ",
    pessoas: (n: number): string => (n === 1 ? "pessoa" : "pessoas"),
    cravaram: (n: number) => (n === 1 ? "1 pessoa cravou" : `${n} cravaram`),
    ninguemCravou: "ninguém cravou",
    acertaram: (p: number) => `, ${p}% acertaram o resultado`,
    ninguemPalpitou: "Ninguém palpitou neste jogo ainda.",
    empate: "Empate",
    barra: (partes: string, n: number) => `Palpites: ${partes}, de ${n} palpites`,
  },
  en: {
    metaTitulo: "Live round · Palpito",
    metaDescricao: "This round's matches, what the community predicted for each one and who's in the lead.",
    status: { aberta: "Predictions open", fechada: "Predictions closed, matches in progress", finalizada: "Round over" } as Record<string, string>,
    foraTitulo: "Round unavailable",
    foraTexto: "The bot didn't respond just now, or there's no open round yet. Try again in a few minutes.",
    palpitaram: (n: number, f: Formatos) => `${f.numero(n)} ${n === 1 ? "person has predicted" : "people have predicted"}.`,
    aindaDa: " There's still time for the matches that haven't started.",
    encerradosRotulo: (t: number, n: number) => `${t} of ${n} matches finished`,
    jogosEncerrados: "matches finished",
    fazer: "Make my predictions",
    jogosTitulo: "Matches and what the community thinks",
    jogosSub: "The bar shows how predictions are split: home win, draw and away win.",
    lideres: "Round leaders",
    ninguemPontuou: "Nobody has scored yet. The table shows up when the first match ends.",
    atualizado: "Updated at",
    noDiscord: ". On Discord, ",
    mesmoResumo: " shows the same summary.",
    aDefinir: "TBD",
    aoVivo: "live",
    encerrado: "finished",
    maisPalpitado: "Most predicted score: ",
    pessoas: (n: number): string => (n === 1 ? "person" : "people"),
    cravaram: (n: number) => (n === 1 ? "1 person nailed it" : `${n} nailed it`),
    ninguemCravou: "nobody nailed it",
    acertaram: (p: number) => `, ${p}% got the result right`,
    ninguemPalpitou: "Nobody has predicted this match yet.",
    empate: "Draw",
    barra: (partes: string, n: number) => `Predictions: ${partes}, out of ${n} predictions`,
  },
};
type Textos = (typeof TEXTOS)["pt"];

export async function generateMetadata(): Promise<Metadata> {
  const t = TEXTOS[idiomaAtual()];
  return { title: t.metaTitulo, description: t.metaDescricao };
}

export default async function RodadaPage() {
  const idioma: Idioma = idiomaAtual();
  const t = TEXTOS[idioma];
  const f = formatos(idioma);
  const d = await carregarRodada();
  const r = d?.rodada;
  if (!d || !r) {
    return (
      <Pagina>
        <ForaDoAr titulo={t.foraTitulo} texto={t.foraTexto} />
      </Pagina>
    );
  }
  const terminados = r.jogos.filter((j) => j.terminou).length;
  const aoVivo = r.jogos.some((j) => j.status === "andamento");
  return (
    <Pagina>
      {r.status !== "finalizada" ? <AutoAtualizar segundos={aoVivo ? 45 : 120} /> : null}
      <Abertura
        titulo={f.rodada(r.numero)}
        sub={
          <>
            {t.status[r.status] ?? r.status}. {t.palpitaram(r.participantes, f)}
            {r.status === "aberta" ? t.aindaDa : ""}
          </>
        }
        lado={
          <div className="rounded-2xl bg-black/50 px-6 py-5 ring-1 ring-white/[0.1]">
            <Led texto={`${terminados}-${r.jogos.length}`} acender cor="#F7B731" rotulo={t.encerradosRotulo(terminados, r.jogos.length)} className="h-12 w-auto" />
            <p className="mt-3 text-sm text-[#C0CAC3]">{t.jogosEncerrados}</p>
          </div>
        }
      >
        {r.status === "aberta" ? (
          <a href="/palpites" className="mt-8 inline-block rounded-md bg-[#F7B731] px-5 py-2.5 text-sm font-semibold text-[#05110C] transition hover:bg-[#ffc94d]">
            {t.fazer}
          </a>
        ) : null}
      </Abertura>

      <section className="mx-auto grid max-w-6xl gap-10 px-5 py-14 sm:px-8 lg:grid-cols-[1fr_20rem] lg:items-start">
        <div>
          <h2 className="font-[family-name:var(--fonte-titulo)] text-3xl font-black">{t.jogosTitulo}</h2>
          <p className="mt-2 text-sm text-[#8A9A90]">{t.jogosSub}</p>
          <ul className="mt-8 space-y-4">
            {r.jogos.map((j) => (
              <CartaoJogo key={j.partidaId} j={j} t={t} f={f} />
            ))}
          </ul>
        </div>
        <aside className="lg:sticky lg:top-24">
          <h2 className="font-[family-name:var(--fonte-titulo)] text-3xl font-black">{t.lideres}</h2>
          {r.lideres.length ? (
            <ol className="mt-6 divide-y divide-white/[0.06] rounded-2xl bg-[#0A1C15] ring-1 ring-white/[0.08]">
              {r.lideres.map((p, i) => (
                <li key={`${i}-${p.nome}`} className="flex items-center gap-3 px-4 py-3">
                  <span className={`w-5 text-right text-sm tabular-nums ${i === 0 ? "font-bold text-[#F7B731]" : "text-[#8A9A90]"}`}>{i + 1}</span>
                  <Rosto p={p} className="h-8 w-8 text-sm" />
                  <NomeMembro p={p} className="min-w-0 flex-1 truncate font-medium" />
                  <span className="shrink-0 text-sm font-semibold tabular-nums">{f.numero(p.pontos)} pts</span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-6 rounded-2xl bg-[#0A1C15] p-6 text-sm text-[#C0CAC3] ring-1 ring-white/[0.08]">{t.ninguemPontuou}</p>
          )}
          <p className="mt-4 text-xs text-[#8A9A90]">
            {t.atualizado} {f.hora(d.geradoEm)}
            {t.noDiscord}
            <code className="text-[#F2EFE6]">/tendencia</code>
            {t.mesmoResumo}
          </p>
        </aside>
      </section>
    </Pagina>
  );
}

function rotuloTime(time: Jogo["mandante"]) {
  return time.sigla && time.sigla !== "—" ? time.sigla : time.nome;
}

function CartaoJogo({ j, t, f }: { j: Jogo; t: Textos; f: Formatos }) {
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
            <span className="text-sm text-[#C0CAC3]">{j.inicio ? f.hora(j.inicio) : t.aDefinir}</span>
          )}
          <span className={`mt-1 block text-xs ${aoVivo ? "font-semibold text-[#F7B731]" : "text-[#8A9A90]"}`}>
            {aoVivo ? t.aoVivo : j.terminou ? t.encerrado : j.inicio ? f.diaCurto(j.inicio) : ""}
          </span>
        </div>
        <div className="flex min-w-0 items-center justify-end gap-3">
          <span className="truncate text-right font-semibold"><span className="sm:hidden">{rotuloTime(j.visitante)}</span><span className="hidden sm:inline">{j.visitante.nome}</span></span>
          <Escudo nome={j.visitante.nome} url={j.visitante.escudo} className="h-9 w-9" />
        </div>
      </div>

      {j.palpites ? (
        <>
          <Divisao j={j} t={t} />
          <p className="mt-3 text-sm text-[#C0CAC3]">
            {j.placarComum ? (
              <>
                {t.maisPalpitado}<strong className="text-[#F2EFE6]">{j.placarComum.placar.join(" x ")}</strong> ({f.numero(j.placarComum.vezes)}{" "}
                {t.pessoas(j.placarComum.vezes)})
              </>
            ) : null}
            {j.terminou ? (
              <>
                {" · "}
                {j.exatos ? <strong className="text-[#F7B731]">{t.cravaram(j.exatos)}</strong> : t.ninguemCravou}
                {certos != null ? t.acertaram(certos) : ""}
              </>
            ) : null}
          </p>
        </>
      ) : (
        <p className="mt-4 text-sm text-[#8A9A90]">{t.ninguemPalpitou}</p>
      )}
    </li>
  );
}

/** Barra dividida em três: mandante (âmbar), empate (cinza) e visitante (giz). */
function Divisao({ j, t }: { j: Jogo; t: Textos }) {
  const partes = [
    { rotulo: rotuloTime(j.mandante), pct: j.mandantePct, cor: "#F7B731" },
    { rotulo: t.empate, pct: j.empatePct, cor: "#5C6B63" },
    { rotulo: rotuloTime(j.visitante), pct: j.visitantePct, cor: "#F2EFE6" },
  ];
  return (
    <div className="mt-5">
      <div
        className="flex h-2.5 gap-[2px] overflow-hidden rounded-full"
        role="img"
        aria-label={t.barra(partes.map((p) => `${p.rotulo} ${p.pct}%`).join(", "), j.palpites)}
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
