import type { Metadata } from "next";
import { Pagina, Abertura } from "@/components/comunidade/Base";
import { ATUALIZACOES, type Atualizacao } from "@/lib/novidades";
import { formatos, type Idioma } from "@/lib/i18n/idioma";
import { idiomaAtual } from "@/lib/i18n/servidor";

/* Notas de atualização: cada atualização do Palpito entra no topo de lib/novidades.ts. */

const TEXTOS = {
  pt: {
    metaTitulo: "Novidades · Palpito",
    metaDescricao: "Tudo o que mudou no Palpito, atualização por atualização.",
    titulo: "Novidades",
    sub: (data: string) => `Tudo o que mudou no Palpito, da atualização mais nova para a mais antiga. A última saiu em ${data}.`,
    duvida: "Dúvida sobre algum comando? Veja a ",
    documentacao: "documentação",
    maisRecente: "mais recente",
    equipe: "Para a equipe",
  },
  en: {
    metaTitulo: "What's new · Palpito",
    metaDescricao: "Everything that changed in Palpito, update by update.",
    titulo: "What's new",
    sub: (data: string) => `Everything that changed in Palpito, from the newest update to the oldest. The latest one came out on ${data}.`,
    duvida: "Questions about a command? Check the ",
    documentacao: "documentation",
    maisRecente: "latest",
    equipe: "For the staff",
  },
};

export async function generateMetadata(): Promise<Metadata> {
  const t = TEXTOS[idiomaAtual()];
  return { title: t.metaTitulo, description: t.metaDescricao };
}

/** Atualização no idioma da visita: usa `en` quando existe; senão, o português. */
function noIdioma(a: Atualizacao, idioma: Idioma): Atualizacao {
  if (idioma !== "en" || !a.en) return a;
  const en = a.en;
  return {
    ...a,
    titulo: en.titulo,
    resumo: en.resumo,
    itens: a.itens.map((x, i) => (en.itens[i] ? { ...x, titulo: en.itens[i].titulo, texto: en.itens[i].texto } : x)),
  };
}

export default function NovidadesPage() {
  const idioma = idiomaAtual();
  const t = TEXTOS[idioma];
  const f = formatos(idioma);
  const lista = ATUALIZACOES.map((a) => noIdioma(a, idioma));
  const [ultima] = lista;
  return (
    <Pagina>
      <Abertura titulo={t.titulo} sub={t.sub(f.dataCurta(ultima.data))}>
        <p className="mt-6 text-sm text-[#8A9A90]">
          {t.duvida}
          <a href="/documentacao" className="text-[#F2EFE6] underline underline-offset-4 hover:text-[#F7B731]">{t.documentacao}</a>.
        </p>
      </Abertura>

      <section className="mx-auto max-w-4xl px-5 py-14 sm:px-8">
        <ol className="relative space-y-14 border-l border-white/[0.1] pl-6 sm:pl-10">
          {lista.map((a, i) => {
            const membros = a.itens.filter((x) => !x.equipe);
            const equipe = a.itens.filter((x) => x.equipe);
            return (
              <li key={`${a.data}-${ATUALIZACOES[i].titulo}`} className="relative">
                <span
                  aria-hidden="true"
                  className={`absolute -left-[31px] top-2 h-3 w-3 rounded-full sm:-left-[47px] ${i === 0 ? "bg-[#F7B731] shadow-[0_0_12px_#F7B731]" : "bg-[#2A4A3B]"}`}
                />
                <time dateTime={a.data} className="text-sm text-[#8A9A90]">
                  {f.dataCurta(a.data)}
                  {i === 0 ? <span className="ml-2 rounded-full bg-[#F7B731] px-2 py-0.5 text-xs font-semibold text-[#05110C]">{t.maisRecente}</span> : null}
                </time>
                <h2 className="mt-1 font-[family-name:var(--fonte-titulo)] text-3xl font-black leading-tight sm:text-4xl">{a.titulo}</h2>
                <p className="mt-2 text-[#C0CAC3]">{a.resumo}</p>
                <ul className="mt-6 grid gap-3 sm:grid-cols-2">
                  {membros.map((x) => (
                    <li key={x.titulo} className="rounded-2xl bg-[#0A1C15] p-5 ring-1 ring-white/[0.08]">
                      <p className="font-semibold">
                        {x.titulo}
                        {x.comando ? <code className="ml-2 rounded bg-white/[0.06] px-1.5 py-0.5 text-sm font-medium text-[#F7B731]">{x.comando}</code> : null}
                      </p>
                      <p className="mt-1 text-sm text-[#C0CAC3]">{x.texto}</p>
                    </li>
                  ))}
                </ul>
                {equipe.length ? (
                  <div className="mt-4 rounded-2xl p-5 ring-1 ring-dashed ring-white/[0.12]">
                    <p className="text-sm font-semibold text-[#C0CAC3]">{t.equipe}</p>
                    <ul className="mt-2 space-y-1.5 text-sm text-[#8A9A90]">
                      {equipe.map((x) => (
                        <li key={x.titulo}>
                          <strong className="font-semibold text-[#C0CAC3]">{x.titulo}:</strong> {x.texto}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ol>
      </section>
    </Pagina>
  );
}
