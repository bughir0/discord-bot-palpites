"use client";
import { useEffect, useState } from "react";
import { Led } from "./Led";
import { useIdioma } from "@/components/i18n/IdiomaProvider";

/** Contagem regressiva para o apito, em LED. Antes de montar no navegador, mostra traços. */
export function Contagem({ iso, className }: { iso: string; className?: string }) {
  const idioma = useIdioma();
  const [agora, setAgora] = useState<number | null>(null);
  useEffect(() => {
    setAgora(Date.now());
    const t = setInterval(() => setAgora(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  let texto = "--:--:--";
  if (agora !== null) {
    const s = Math.max(0, Math.floor((new Date(iso).getTime() - agora) / 1000));
    const d = Math.floor(s / 86400);
    const h = String(Math.floor((s % 86400) / 3600)).padStart(2, "0");
    const m = String(Math.floor((s % 3600) / 60)).padStart(2, "0");
    const ss = String(s % 60).padStart(2, "0");
    texto = s === 0 ? "00:00:00" : d > 0 ? `${d}D ${h}:${m}` : `${h}:${m}:${ss}`;
  }
  return <Led texto={texto} className={className} rotulo={idioma === "en" ? `${texto} to kickoff` : `Faltam ${texto} para o apito`} />;
}
