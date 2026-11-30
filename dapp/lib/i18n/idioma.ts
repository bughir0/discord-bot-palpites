/**
 * Idiomas do site: português do Brasil (padrão) e inglês.
 * Este arquivo serve para servidor e navegador (sem imports de servidor).
 *
 * Como usar numa página (componente de servidor):
 *   const idioma = idiomaAtual();            // de "@/lib/i18n/servidor"
 *   const f = formatos(idioma);              // números e datas no formato do idioma
 *   const t = TEXTOS[idioma];                // dicionário local da página: { pt: {...}, en: {...} }
 * Num componente de navegador: const idioma = useIdioma();  // de "@/components/i18n/IdiomaProvider"
 */
export type Idioma = "pt" | "en";
export const IDIOMAS: Idioma[] = ["pt", "en"];
export const COOKIE_IDIOMA = "palpito.idioma";
export const ehIdioma = (v: unknown): v is Idioma => v === "pt" || v === "en";

const TZ = "America/Sao_Paulo";
const MESES = {
  pt: ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"],
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
};
const MESES_LONGOS = {
  pt: ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"],
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
};

/** Lê datas do bot ("2026-11-30", "2026-11-30 12:00:00" ou ISO) como UTC. */
function lerData(iso: string) {
  return new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso.replace(" ", "T") + (/[zZ]|[+-]\d\d:?\d\d$/.test(iso) ? "" : "Z"));
}

/** Formatos de número e data do idioma. */
export function formatos(idioma: Idioma) {
  const local = idioma === "en" ? "en-US" : "pt-BR";
  const numero = (n: number) => Number(n ?? 0).toLocaleString(local);
  return {
    idioma,
    local,
    numero,
    /** "3 placares exatos" / "1 placar exato". */
    pl: (n: number, um: string, varios: string) => `${numero(n)} ${n === 1 ? um : varios}`,
    /** 30 de nov / Nov 30 */
    dataCurta: (iso: string) => lerData(iso).toLocaleDateString(local, { day: "2-digit", month: "short", timeZone: TZ }).replace(".", ""),
    /** "2026-11" → nov / Nov */
    mesCurto: (ym: string) => MESES[idioma][Number(ym.slice(5, 7)) - 1] ?? ym,
    /** "2026-11" → novembro de 2026 / November 2026 */
    mesLongo: (ym: string) => {
      const m = MESES_LONGOS[idioma][Number(ym.slice(5, 7)) - 1] ?? ym;
      return idioma === "en" ? `${m} ${ym.slice(0, 4)}` : `${m} de ${ym.slice(0, 4)}`;
    },
    hora: (iso: string) => new Date(iso).toLocaleTimeString(local, { hour: "2-digit", minute: "2-digit", timeZone: TZ }),
    diaLongo: (iso: string) => new Date(iso).toLocaleDateString(local, { weekday: "long", day: "numeric", month: "long", timeZone: TZ }),
    diaCurto: (iso: string) => new Date(iso).toLocaleDateString(local, { weekday: "short", day: "2-digit", month: "2-digit", timeZone: TZ }),
    /** 1ª rodada / Round 1 */
    rodada: (n: number) => (idioma === "en" ? `Round ${n}` : `${n}ª rodada`),
    /** 1ª / R1 (curto, para eixos e listas) */
    rodadaCurta: (n: number) => (idioma === "en" ? `R${n}` : `${n}ª`),
    /** 1º / 1st */
    posicao: (n: number) => (idioma === "en" ? `${n}${ordinalEn(n)}` : `${n}º`),
    temporada: (n: number) => (n === 0 ? (idioma === "en" ? "Preseason" : "Pré-temporada") : idioma === "en" ? `Season ${n}` : `Temporada ${n}`),
  };
}
export type Formatos = ReturnType<typeof formatos>;

function ordinalEn(n: number) {
  const r = n % 100;
  if (r >= 11 && r <= 13) return "th";
  return ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th";
}
