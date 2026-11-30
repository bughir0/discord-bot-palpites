import type { Metadata } from "next";
import { Pagina, Abertura, Secao, ForaDoAr, Rosto, NomeMembro } from "@/components/comunidade/Base";
import { carregarCopa, type JogoCopa } from "@/lib/temporada";
import type { Pessoa } from "@/lib/estatisticas";
import { Lista, Item } from "@/components/anim/Anim";
import { formatos, type Idioma } from "@/lib/i18n/idioma";
import { idiomaAtual } from "@/lib/i18n/servidor";
import { doBot } from "@/lib/i18n/bot";

/* Copa do servidor: mata-mata entre membros decidido pelos pontos de palpite de cada rodada. */

export const dynamic = "force-dynamic";

const TEXTOS = {
  pt: {
    metaTitulo: "Copa do servidor · Palpito",
    metaDescricao: "Chaveamento da copa do Palpito: em cada fase, quem fizer mais pontos de palpite na rodada passa.",
    folga: "folga",
    passou: "(passou)",
    parcial: " · parcial",
    esperando: "esperando a rodada abrir",
    foraTitulo: "Copa fora do ar",
    foraTexto: "O bot não respondeu agora. Tente de novo em alguns minutos.",
    titulo: "Copa do servidor",
    semCopa: "Não há copa agora. Quando a equipe abrir as inscrições, você entra pelo botão Copa da Central do Palpito ou com /copa ver.",
    inscricoes: (i: string, v: string) => `Inscrições abertas: ${i} de ${v} vagas.`,
    encerrada: "Copa encerrada.",
    mataMata: (i: string) => `${i} participantes em mata-mata.`,
    regra: " Em cada fase, quem fizer mais pontos de palpite na rodada passa; empate vai para quem cravou mais placares.",
    premio: (p: string) => ` O campeão leva ${p} pts.`,
    campeao: "Campeão",
    vice: "Vice:",
    chaveTitulo: "Chaveamento",
    chaveSub: "As fases vão da esquerda para a direita. Placar em destaque é parcial da rodada em andamento.",
    entrarTitulo: "Como entrar",
    entrarSub: "O chaveamento é sorteado quando a equipe fecha as inscrições.",
    toque: "Toque em",
    naCentral: "na Central do Palpito ou use",
    noDiscord: "no Discord e depois em",
    quero: "“Quero participar”",
    gratis: ". Não custa nada: basta palpitar normalmente nas rodadas.",
  },
  en: {
    metaTitulo: "Server Cup · Palpito",
    metaDescricao: "The Palpito cup bracket: in each stage, whoever scores more prediction points in the round goes through.",
    folga: "bye",
    passou: "(went through)",
    parcial: " · live score",
    esperando: "waiting for the round to open",
    foraTitulo: "The cup is offline",
    foraTexto: "The bot didn't respond just now. Try again in a few minutes.",
    titulo: "Server Cup",
    semCopa: "There's no cup right now. When the team opens sign-ups, join with the Copa button in the Palpito hub or with /copa ver.",
    inscricoes: (i: string, v: string) => `Sign-ups open: ${i} of ${v} spots taken.`,
    encerrada: "The cup is over.",
    mataMata: (i: string) => `${i} players in the knockout stage.`,
    regra: " In each stage, whoever scores more prediction points in the round goes through; ties go to whoever nailed more exact scores.",
    premio: (p: string) => ` The champion takes ${p} pts.`,
    campeao: "Champion",
    vice: "Runner-up:",
    chaveTitulo: "Bracket",
    chaveSub: "Stages run from left to right. Highlighted scores are live from the round in progress.",
    entrarTitulo: "How to join",
    entrarSub: "The bracket is drawn when the team closes sign-ups.",
    toque: "Tap",
    naCentral: "in the Palpito hub or use",
    noDiscord: "on Discord, then tap",
    quero: "“Quero participar”",
    gratis: ". It's free: just predict as usual each round.",
  },
};

export async function generateMetadata(): Promise<Metadata> {
  const t = TEXTOS[idiomaAtual()];
  return { title: t.metaTitulo, description: t.metaDescricao };
}

function Lado({ p, pontos, venceu, decidido, idioma }: { p: Pessoa | null; pontos: number | null; venceu: boolean; decidido: boolean; idioma: Idioma }) {
  const t = TEXTOS[idioma];
  if (!p) return <div className="px-4 py-3 text-sm text-[#8A9A90]">{t.folga}</div>;
  return (
    <div className={`flex items-center gap-3 px-4 py-3 ${decidido && !venceu ? "opacity-50" : ""}`}>
      <Rosto p={p} className="h-8 w-8 text-xs" />
      <NomeMembro p={p} className={`min-w-0 flex-1 truncate text-sm ${venceu ? "font-bold" : "font-medium"}`} />
      {pontos !== null ? <span className="font-[family-name:var(--fonte-titulo)] text-xl font-black tabular-nums">{formatos(idioma).numero(pontos)}</span> : null}
      {venceu ? <span className="sr-only">{t.passou}</span> : null}
    </div>
  );
}

function Confronto({ j, idioma }: { j: JogoCopa; idioma: Idioma }) {
  const t = TEXTOS[idioma];
  const f = formatos(idioma);
  return (
    <li className={`overflow-hidden rounded-xl bg-[#0A1C15] ring-1 ${j.decidido ? "ring-white/[0.08]" : "ring-[#F7B731]/30"}`}>
      <Lado p={j.a} pontos={j.folga ? null : j.pontosA} venceu={j.venceu === "a"} decidido={j.decidido} idioma={idioma} />
      <div className="border-t border-white/[0.06]" />
      <Lado p={j.b} pontos={j.folga ? null : j.pontosB} venceu={j.venceu === "b"} decidido={j.decidido} idioma={idioma} />
      {!j.folga ? (
        <p className="border-t border-white/[0.06] px-4 py-1.5 text-xs text-[#8A9A90]">
          {!j.decidido && j.rodada ? <span className="ao-vivo-ponto mr-2 align-middle" aria-hidden="true" /> : null}
          {j.rodada ? `${f.rodada(j.rodada)}${j.decidido ? "" : t.parcial}` : t.esperando}
        </p>
      ) : null}
    </li>
  );
}

export default async function CopaPage() {
  const idioma = idiomaAtual();
  const t = TEXTOS[idioma];
  const f = formatos(idioma);
  const d = await carregarCopa();
  if (!d) {
    return (
      <Pagina>
        <ForaDoAr titulo={t.foraTitulo} texto={t.foraTexto} />
      </Pagina>
    );
  }
  const c = d.copa;
  if (!c) {
    return (
      <Pagina>
        <Abertura titulo={t.titulo} sub={t.semCopa} />
      </Pagina>
    );
  }
  const status =
    c.status === "inscricoes"
      ? t.inscricoes(f.numero(c.inscritos), f.numero(c.vagas))
      : c.status === "encerrada"
        ? t.encerrada
        : t.mataMata(f.numero(c.inscritos));
  return (
    <Pagina>
      <Abertura
        titulo={c.nome}
        sub={`${status}${t.regra}${c.premio ? t.premio(f.numero(c.premio)) : ""}`}
        lado={
          c.campeao ? (
            <div className="flex items-center gap-4 rounded-2xl bg-black/50 p-5 ring-1 ring-[#F7B731]/50">
              <Rosto p={c.campeao} className="h-16 w-16 text-xl" />
              <div>
                <p className="text-sm text-[#F7B731]">{t.campeao}</p>
                <NomeMembro p={c.campeao} className="font-[family-name:var(--fonte-titulo)] text-3xl font-black" />
                {c.vice ? <p className="text-sm text-[#8A9A90]">{t.vice} {c.vice.nome}</p> : null}
              </div>
            </div>
          ) : null
        }
      />
      {d.fases?.length ? (
        <Secao titulo={t.chaveTitulo} sub={t.chaveSub}>
          <div className="-mx-5 overflow-x-auto px-5 pb-4 sm:mx-0 sm:px-0">
            <Lista as="div" className="flex min-w-max gap-6">
              {d.fases.map((fase) => (
                <Item as="section" subindo key={fase.nome} className="w-64 shrink-0" aria-label={doBot(fase.nome, idioma)}>
                  <h3 className="mb-4 font-[family-name:var(--fonte-titulo)] text-2xl font-black">{doBot(fase.nome, idioma)}</h3>
                  <ol className="flex flex-col justify-around gap-4">
                    {fase.jogos.map((j, i) => (
                      <Confronto key={i} j={j} idioma={idioma} />
                    ))}
                  </ol>
                </Item>
              ))}
            </Lista>
          </div>
        </Secao>
      ) : (
        <Secao titulo={t.entrarTitulo} sub={t.entrarSub}>
          <p className="max-w-xl text-[#C0CAC3]">
            {t.toque} <strong className="text-[#F2EFE6]">Copa</strong> {t.naCentral} <code className="text-[#F2EFE6]">/copa ver</code> {t.noDiscord} {t.quero}
            {t.gratis}
          </p>
        </Secao>
      )}
    </Pagina>
  );
}
