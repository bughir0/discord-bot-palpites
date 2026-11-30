/**
 * Busca no bot com cache que NUNCA guarda falha.
 *
 * Antes, cada página guardava a primeira resposta por alguns minutos (ISR). Se o bot estava fora do ar
 * ou ainda sem a rota (no deploy, por exemplo), a página "fora do ar" ficava guardada e o primeiro
 * visitante via o erro. Agora só respostas boas entram no cache; falha vira null na hora e a próxima
 * visita tenta de novo.
 */
import { unstable_cache } from "next/cache";

export function baseBot() {
  return (process.env.BOT_API_URL || process.env.NEXT_PUBLIC_BOT_API_URL || "https://palpito-api.squareweb.app").replace(/\/+$/, "");
}

async function pegar<T extends { ok: true }>(caminho: string, ms: number): Promise<T> {
  const r = await fetch(`${baseBot()}${caminho}`, { cache: "no-store", signal: AbortSignal.timeout(ms) });
  if (r.status === 404) throw new NaoExiste();
  if (!r.ok) throw new Error(`bot respondeu ${r.status}`);
  const j = (await r.json()) as T;
  if (!j?.ok) throw new Error("resposta sem ok");
  return j;
}
class NaoExiste extends Error {}

/** Link de convite do bot e quantos servidores jogam a liga. */
export const carregarConvite = () => buscarBot<{ ok: true; url: string; servidores: number | null }>("/api/convite", 3600, 4000);

/** null quando o bot não respondeu, não tem a rota ou o recurso não existe. */
export async function buscarBot<T extends { ok: true }>(caminho: string, revalidate: number, ms = 12000): Promise<T | null> {
  try {
    if (process.env.NEXT_RUNTIME === "edge") {
      // Rotas de imagem rodam no edge: lá usa o cache do próprio fetch.
      const r = await fetch(`${baseBot()}${caminho}`, { next: { revalidate }, signal: AbortSignal.timeout(ms) });
      if (!r.ok) return null;
      const j = (await r.json()) as T;
      return j?.ok ? j : null;
    }
    return await unstable_cache(() => pegar<T>(caminho, ms), ["bot", caminho], { revalidate })();
  } catch {
    return null;
  }
}
