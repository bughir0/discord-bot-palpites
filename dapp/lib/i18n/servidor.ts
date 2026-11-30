import { cookies, headers } from "next/headers";
import { COOKIE_IDIOMA, ehIdioma, type Idioma } from "@/lib/i18n/idioma";

/**
 * Idioma da visita: o escolhido no seletor (cookie) ou, na primeira visita, o do navegador
 * (inglês vira EN; qualquer outro, PT). Só em componentes de servidor.
 */
export function idiomaAtual(): Idioma {
  const c = cookies().get(COOKIE_IDIOMA)?.value;
  if (ehIdioma(c)) return c;
  const aceita = headers().get("accept-language") ?? "";
  const primeiro = aceita.split(",")[0]?.trim().toLowerCase() ?? "";
  return primeiro.startsWith("en") ? "en" : "pt";
}
