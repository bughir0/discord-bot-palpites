import type { Metadata } from "next";
import { Pagina, Abertura, Secao, ForaDoAr, Rosto, NomeMembro } from "@/components/comunidade/Base";
import { carregarCopa, type JogoCopa } from "@/lib/temporada";
import { numero } from "@/lib/estatisticas";
import type { Pessoa } from "@/lib/estatisticas";
import { Lista, Item } from "@/components/anim/Anim";

/* Copa do servidor: mata-mata entre membros decidido pelos pontos de palpite de cada rodada. */

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Copa do servidor · Palpito",
  description: "Chaveamento da copa do Palpito: em cada fase, quem fizer mais pontos de palpite na rodada passa.",
};

function Lado({ p, pontos, venceu, decidido }: { p: Pessoa | null; pontos: number | null; venceu: boolean; decidido: boolean }) {
  if (!p) return <div className="px-4 py-3 text-sm text-[#8A9A90]">folga</div>;
  return (
    <div className={`flex items-center gap-3 px-4 py-3 ${decidido && !venceu ? "opacity-50" : ""}`}>
      <Rosto p={p} className="h-8 w-8 text-xs" />
      <NomeMembro p={p} className={`min-w-0 flex-1 truncate text-sm ${venceu ? "font-bold" : "font-medium"}`} />
      {pontos !== null ? <span className="font-[family-name:var(--fonte-titulo)] text-xl font-black tabular-nums">{numero(pontos)}</span> : null}
      {venceu ? <span className="sr-only">(passou)</span> : null}
    </div>
  );
}

function Confronto({ j }: { j: JogoCopa }) {
  return (
    <li className={`overflow-hidden rounded-xl bg-[#0A1C15] ring-1 ${j.decidido ? "ring-white/[0.08]" : "ring-[#F7B731]/30"}`}>
      <Lado p={j.a} pontos={j.folga ? null : j.pontosA} venceu={j.venceu === "a"} decidido={j.decidido} />
      <div className="border-t border-white/[0.06]" />
      <Lado p={j.b} pontos={j.folga ? null : j.pontosB} venceu={j.venceu === "b"} decidido={j.decidido} />
      {!j.folga ? (
        <p className="border-t border-white/[0.06] px-4 py-1.5 text-xs text-[#8A9A90]">
          {!j.decidido && j.rodada ? <span className="ao-vivo-ponto mr-2 align-middle" aria-hidden="true" /> : null}
          {j.rodada ? `${j.rodada}ª rodada${j.decidido ? "" : " · parcial"}` : "esperando a rodada abrir"}
        </p>
      ) : null}
    </li>
  );
}

export default async function CopaPage() {
  const d = await carregarCopa();
  if (!d) {
    return (
      <Pagina>
        <ForaDoAr titulo="Copa fora do ar" texto="O bot não respondeu agora. Tente de novo em alguns minutos." />
      </Pagina>
    );
  }
  const c = d.copa;
  if (!c) {
    return (
      <Pagina>
        <Abertura titulo="Copa do servidor" sub="Não há copa agora. Quando a equipe abrir as inscrições, você entra pelo botão Copa da Central do Palpito ou com /copa ver." />
      </Pagina>
    );
  }
  const status =
    c.status === "inscricoes"
      ? `Inscrições abertas: ${c.inscritos} de ${c.vagas} vagas.`
      : c.status === "encerrada"
        ? "Copa encerrada."
        : `${c.inscritos} participantes em mata-mata.`;
  return (
    <Pagina>
      <Abertura
        titulo={c.nome}
        sub={`${status} Em cada fase, quem fizer mais pontos de palpite na rodada passa; empate vai para quem cravou mais placares.${c.premio ? ` O campeão leva ${numero(c.premio)} pts.` : ""}`}
        lado={
          c.campeao ? (
            <div className="flex items-center gap-4 rounded-2xl bg-black/50 p-5 ring-1 ring-[#F7B731]/50">
              <Rosto p={c.campeao} className="h-16 w-16 text-xl" />
              <div>
                <p className="text-sm text-[#F7B731]">Campeão</p>
                <NomeMembro p={c.campeao} className="font-[family-name:var(--fonte-titulo)] text-3xl font-black" />
                {c.vice ? <p className="text-sm text-[#8A9A90]">Vice: {c.vice.nome}</p> : null}
              </div>
            </div>
          ) : null
        }
      />
      {d.fases?.length ? (
        <Secao titulo="Chaveamento" sub="As fases vão da esquerda para a direita. Placar em destaque é parcial da rodada em andamento.">
          <div className="-mx-5 overflow-x-auto px-5 pb-4 sm:mx-0 sm:px-0">
            <Lista as="div" className="flex min-w-max gap-6">
              {d.fases.map((f) => (
                <Item as="section" subindo key={f.nome} className="w-64 shrink-0" aria-label={f.nome}>
                  <h3 className="mb-4 font-[family-name:var(--fonte-titulo)] text-2xl font-black">{f.nome}</h3>
                  <ol className="flex flex-col justify-around gap-4">
                    {f.jogos.map((j, i) => (
                      <Confronto key={i} j={j} />
                    ))}
                  </ol>
                </Item>
              ))}
            </Lista>
          </div>
        </Secao>
      ) : (
        <Secao titulo="Como entrar" sub="O chaveamento é sorteado quando a equipe fecha as inscrições.">
          <p className="max-w-xl text-[#C0CAC3]">
            Toque em <strong className="text-[#F2EFE6]">Copa</strong> na Central do Palpito ou use <code className="text-[#F2EFE6]">/copa ver</code> no Discord e depois em
            “Quero participar”. Não custa nada: basta palpitar normalmente nas rodadas.
          </p>
        </Secao>
      )}
    </Pagina>
  );
}
