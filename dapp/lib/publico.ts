/** Dados públicos da rodada (rota /api/palpites/publico do bot). Sem nada de usuário. */
export type JogoPublico = {
  mandante: string;
  visitante: string;
  escudoMandante: string | null;
  escudoVisitante: string | null;
  dataIso: string | null;
  estadio: string | null;
  aberta: boolean;
  placar: { mandante: number; visitante: number } | null;
};

export type Publico = {
  ok: true;
  rodada: { numero: number; aberta: boolean } | null;
  palpites: number;
  palpiteiros: number;
  regras: { pontosExato: number; pontosVencedor: number; multExato: number; multVencedor: number };
  chz: { enabled: boolean; multExato: number; multVencedor: number; min: string; rede: string };
  partidas: JogoPublico[];
};

function baseBot() {
  return (process.env.BOT_API_URL || process.env.NEXT_PUBLIC_BOT_API_URL || "https://palpito-api.squareweb.app").replace(/\/+$/, "");
}

/** null se o bot não respondeu: a home mostra a versão sem dados ao vivo. */
export async function carregarPublico(): Promise<Publico | null> {
  try {
    const r = await fetch(`${baseBot()}/api/palpites/publico`, {
      next: { revalidate: 60 },
      signal: AbortSignal.timeout(4000),
    });
    if (!r.ok) return null;
    const j = (await r.json()) as Publico;
    return j?.ok ? j : null;
  } catch {
    return null;
  }
}

const TZ = "America/Sao_Paulo";
export const hora = (iso: string | null) =>
  iso ? new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: TZ }) : "--:--";
export const diaCurto = (iso: string | null) => {
  if (!iso) return "A definir";
  const s = new Date(iso).toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", timeZone: TZ }).replace(".", "");
  return s.charAt(0).toUpperCase() + s.slice(1);
};
export const diaLongo = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long", timeZone: TZ }) : "Data a definir";
