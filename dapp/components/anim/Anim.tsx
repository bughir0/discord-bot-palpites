"use client";
/*
 * Animações do site, no tema "estádio à noite": o refletor acende na abertura, números contam até o valor,
 * barras e pódios crescem quando entram na tela e rankings chegam em cascata. Tudo roda uma vez só e
 * respeita "reduzir movimento" do sistema (aí tudo aparece pronto, sem animar).
 */
import { animate, motion, useInView, useReducedMotion, type Variants } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useIdioma } from "@/components/i18n/IdiomaProvider";

const SAIDA = [0.22, 1, 0.36, 1] as const;

/** Abertura: sai do escuro e ganha foco, como o placar quando a luz acende. */
export function Entrada({ children, atraso = 0, className }: { children: ReactNode; atraso?: number; className?: string }) {
  const parado = useReducedMotion();
  if (parado) return <div className={className}>{children}</div>;
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 18, filter: "blur(8px)" }}
      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      transition={{ duration: 0.8, delay: atraso, ease: SAIDA }}
    >
      {children}
    </motion.div>
  );
}

const lista: Variants = { fora: {}, dentro: { transition: { staggerChildren: 0.045 } } };
const item: Variants = {
  fora: { opacity: 0, x: -14 },
  dentro: { opacity: 1, x: 0, transition: { duration: 0.45, ease: SAIDA } },
};
const itemSubindo: Variants = {
  fora: { opacity: 0, y: 20 },
  dentro: { opacity: 1, y: 0, transition: { duration: 0.55, ease: SAIDA } },
};

type Tag = "ol" | "ul" | "div";
/** Lista que entra em cascata quando aparece na tela. Use com <Item>. */
export function Lista({ as = "ul", className, children, ...rest }: { as?: Tag; className?: string; children: ReactNode; "aria-label"?: string }) {
  const parado = useReducedMotion();
  const M = as === "ol" ? motion.ol : as === "div" ? motion.div : motion.ul;
  if (parado) {
    const T = as;
    return (
      <T className={className} {...rest}>
        {children}
      </T>
    );
  }
  return (
    <M className={className} variants={lista} initial="fora" whileInView="dentro" viewport={{ once: true, amount: 0.1 }} {...rest}>
      {children}
    </M>
  );
}
export function Item({ className, children, subindo, as = "li", ...rest }: { className?: string; children: ReactNode; subindo?: boolean; as?: "li" | "section" | "div"; "aria-label"?: string; style?: React.CSSProperties }) {
  const M = as === "section" ? motion.section : as === "div" ? motion.div : motion.li;
  return (
    <M className={className} variants={subindo ? itemSubindo : item} {...rest}>
      {children}
    </M>
  );
}

/** Barra horizontal que cresce até `pct` quando aparece. */
export function Barra({ pct, className, atraso = 0 }: { pct: number; className?: string; atraso?: number }) {
  const parado = useReducedMotion();
  const largura = `${Math.max(2, Math.min(100, pct))}%`;
  if (parado) return <span className={className} style={{ width: largura }} />;
  return (
    <motion.span
      className={className}
      initial={{ width: "0%" }}
      whileInView={{ width: largura }}
      viewport={{ once: true }}
      transition={{ duration: 0.9, delay: atraso, ease: SAIDA }}
    />
  );
}

/** Bloco que sobe do chão (degraus do pódio). */
export function Subir({ children, className, atraso = 0 }: { children: ReactNode; className?: string; atraso?: number }) {
  const parado = useReducedMotion();
  if (parado) return <span className={className}>{children}</span>;
  return (
    <motion.span
      className={className}
      style={{ transformOrigin: "bottom" }}
      initial={{ scaleY: 0 }}
      whileInView={{ scaleY: 1 }}
      viewport={{ once: true }}
      transition={{ duration: 0.7, delay: atraso, ease: SAIDA }}
    >
      {children}
    </motion.span>
  );
}

/** Número que conta de 0 até o valor quando aparece. Sem JavaScript, mostra o valor direto. */
export function Contador({ valor, className, sufixo = "" }: { valor: number; className?: string; sufixo?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const visto = useInView(ref, { once: true, amount: 0.6 });
  const parado = useReducedMotion();
  const local = useIdioma() === "en" ? "en-US" : "pt-BR";
  const fmt = (n: number) => Math.round(n).toLocaleString(local) + sufixo;
  const [texto, setTexto] = useState(fmt(valor));
  const [preparado, setPreparado] = useState(false);
  useEffect(() => {
    if (parado || !valor) return;
    setTexto(fmt(0));
    setPreparado(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!preparado || !visto) return;
    const c = animate(0, valor, { duration: Math.min(1.6, 0.6 + Math.log10(valor + 1) * 0.3), ease: SAIDA, onUpdate: (v) => setTexto(fmt(v)) });
    return () => c.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preparado, visto, valor]);
  return (
    <span ref={ref} className={className}>
      <span className="sr-only">{fmt(valor)}</span>
      <span aria-hidden="true">{texto}</span>
    </span>
  );
}
