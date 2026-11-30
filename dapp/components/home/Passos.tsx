"use client";
import { motion } from "motion/react";
import { useIdioma } from "@/components/i18n/IdiomaProvider";

const PASSOS = {
  pt: [
    { titulo: "Entra com o Discord", texto: "Um clique, com a conta que você já usa no servidor da comunidade. Sem cadastro novo." },
    { titulo: "Crava o placar", texto: "Escolhe o modo, preenche os gols e manda. Dá pra mudar até o apito inicial." },
    { titulo: "Acompanha a rodada", texto: "Quando o jogo acaba, o bot confere, paga os prêmios e atualiza o ranking sozinho." },
  ],
  en: [
    { titulo: "Sign in with Discord", texto: "One click, with the account you already use on the community server. No new sign-up." },
    { titulo: "Predict the score", texto: "Pick a mode, fill in the goals and send it. You can change it until kickoff." },
    { titulo: "Follow the round", texto: "When the game ends, the bot checks the results, pays out prizes and updates the ranking on its own." },
  ],
};

/** Passo a passo (é uma sequência de verdade, por isso os números). A linha se desenha ao rolar até aqui. */
export function Passos() {
  const idioma = useIdioma();
  return (
    <ol className="relative grid gap-10 md:grid-cols-3 md:gap-8">
      <motion.span
        aria-hidden="true"
        className="absolute left-[1.15rem] top-0 hidden h-px origin-left bg-gradient-to-r from-[#F7B731]/70 via-[#F7B731]/30 to-transparent md:block"
        style={{ right: "8%", top: "1.15rem" }}
        initial={{ scaleX: 0 }}
        whileInView={{ scaleX: 1 }}
        viewport={{ once: true, amount: 0.6 }}
        transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
      />
      {PASSOS[idioma].map((p, i) => (
        <li key={p.titulo} className="relative">
          <span className="relative z-10 grid h-[2.3rem] w-[2.3rem] place-items-center rounded-full bg-[#05110C] font-[family-name:var(--fonte-titulo)] text-lg font-black text-[#F7B731] ring-1 ring-[#F7B731]/50">
            {i + 1}
          </span>
          <h3 className="mt-5 font-[family-name:var(--fonte-titulo)] text-2xl font-extrabold">{p.titulo}</h3>
          <p className="mt-2 max-w-[34ch] text-[#C0CAC3]">{p.texto}</p>
        </li>
      ))}
    </ol>
  );
}
