"use client";
import { motion } from "motion/react";

/* Fonte de placar 5x7: cada "1" é um ponto de LED aceso. */
const F: Record<string, string[]> = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  D: ["11100", "10010", "10001", "10001", "10001", "10010", "11100"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["11111", "00100", "00100", "00100", "00100", "00100", "11111"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  X: ["00000", "00000", "10001", "01010", "00100", "01010", "10001"],
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00010", "00100", "01000", "11111"],
  "3": ["11111", "00010", "00100", "00010", "00001", "10001", "01110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
  ":": ["00000", "00100", "00100", "00000", "00100", "00100", "00000"],
  "-": ["00000", "00000", "00000", "01110", "00000", "00000", "00000"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
};

/**
 * Texto em pontos de LED (SVG). Com `acender`, os pontos acendem coluna a coluna
 * uma vez, ao carregar (a única animação automática da página).
 */
export function Led({
  texto,
  className,
  cor = "#F7B731",
  apagados = true,
  acender = false,
  rotulo,
}: {
  texto: string;
  className?: string;
  cor?: string;
  apagados?: boolean;
  acender?: boolean;
  rotulo?: string;
}) {
  const chars = [...texto.toUpperCase()];
  const colunas = chars.length * 6 - 1;
  const acesos: { x: number; y: number; col: number }[] = [];
  const off: { x: number; y: number }[] = [];
  chars.forEach((ch, i) => {
    const g = F[ch] ?? F[" "];
    for (let l = 0; l < 7; l++)
      for (let c = 0; c < 5; c++) {
        const x = i * 6 + c;
        if (g[l][c] === "1") acesos.push({ x, y: l, col: x });
        else off.push({ x, y: l });
      }
  });
  return (
    <svg
      viewBox={`-0.5 -0.5 ${colunas} 7`}
      className={className}
      role="img"
      aria-label={rotulo ?? texto}
      style={{ overflow: "visible" }}
    >
      {apagados && (
        <g fill="#F2EFE6" fillOpacity={0.06}>
          {off.map((p) => (
            <circle key={`o${p.x}-${p.y}`} cx={p.x} cy={p.y} r={0.36} />
          ))}
        </g>
      )}
      <g fill={cor} style={{ filter: `drop-shadow(0 0 0.35px ${cor}) drop-shadow(0 0 1.2px ${cor}88)` }}>
        {acesos.map((p) =>
          acender ? (
            <motion.circle
              key={`a${p.x}-${p.y}`}
              cx={p.x}
              cy={p.y}
              r={0.4}
              initial={{ opacity: 0 }}
              animate={{ opacity: [0, 1, 0.35, 1] }}
              transition={{ duration: 0.5, delay: 0.15 + p.col * 0.022, times: [0, 0.4, 0.6, 1] }}
            />
          ) : (
            <circle key={`a${p.x}-${p.y}`} cx={p.x} cy={p.y} r={0.4} />
          ),
        )}
      </g>
    </svg>
  );
}
