import type { Config } from "tailwindcss";

/*
 * Tema "jogo noturno" (o mesmo do site de palpites):
 * gramado à noite + o âmbar dos placares de LED.
 * `chiliz` continua existindo como nome, mas agora é o âmbar do placar (ação principal);
 * `zinc` vira a escala de neutros esverdeados (giz → gramado), então o site inteiro muda junto.
 */
const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        chiliz: {
          DEFAULT: "#F7B731",
          dark: "#05110C",
          gold: "#F7B731",
        },
        campo: {
          950: "#05110C",
          900: "#0A1C15",
          850: "#0E241B",
          800: "#122C21",
          700: "#1B3B2D",
        },
        giz: { DEFAULT: "#F2EFE6", 2: "#C0CAC3", 3: "#8A9A90" },
        placar: "#F7B731",
        pimenta: "#FF7A2F",
        chz: "#E8384A",
        ok: "#5FD38D",
        zinc: {
          50: "#F7F5EF",
          100: "#F2EFE6",
          200: "#DCE0D8",
          300: "#C0CAC3",
          400: "#A2AFA6",
          500: "#8A9A90",
          600: "#66776C",
          700: "#34483D",
          800: "#1B3B2D",
          900: "#0E241B",
          950: "#0A1C15",
        },
      },
      fontFamily: {
        titulo: ["var(--fonte-titulo)", "Arial Narrow", "system-ui", "sans-serif"],
        sans: ["var(--fonte-texto)", "system-ui", "Segoe UI", "sans-serif"],
      },
      animation: {
        "fade-up": "fade-up 0.6s cubic-bezier(0.22, 1, 0.36, 1) forwards",
      },
      keyframes: {
        "fade-up": {
          from: { opacity: "0", transform: "translateY(10px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
      },
    },
  },
  plugins: [],
};

export default config;
