"use client";
import type { ItemAgenda } from "@/lib/comunidade";
import { useIdioma } from "@/components/i18n/IdiomaProvider";
import { doBot } from "@/lib/i18n/bot";

const TEXTOS = {
  pt: { google: "Google Agenda", ics: "Baixar .ics" },
  en: { google: "Google Calendar", ics: "Download .ics" },
};

const fmtGoogle = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

/** Links para pôr o item na agenda: Google Agenda e arquivo .ics (Apple, Outlook e outros). */
export function Calendario({ item }: { item: ItemAgenda }) {
  const idioma = useIdioma();
  const t = TEXTOS[idioma];
  const titulo = doBot(item.titulo, idioma);
  const detalhe = doBot(item.detalhe, idioma);
  const ini = new Date(item.inicio);
  const fim = new Date(ini.getTime() + item.duracaoMin * 60_000);
  const google =
    "https://calendar.google.com/calendar/render?action=TEMPLATE" +
    `&text=${encodeURIComponent(titulo)}&dates=${fmtGoogle(ini)}/${fmtGoogle(fim)}` +
    `&details=${encodeURIComponent(`${detalhe}\nPalpito: https://palpito-discord.vercel.app/agenda`)}`;

  function baixarIcs() {
    const uid = `${fmtGoogle(ini)}-${item.titulo.replace(/\W+/g, "").slice(0, 30)}@palpito`;
    const esc = (s: string) => s.replace(/[\,;]/g, (c) => `\${c}`).replace(/\n/g, "\n");
    const ics = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Palpito//Agenda//PT",
      "BEGIN:VEVENT",
      `UID:${uid}`,
      `DTSTAMP:${fmtGoogle(new Date())}`,
      `DTSTART:${fmtGoogle(ini)}`,
      `DTEND:${fmtGoogle(fim)}`,
      `SUMMARY:${esc(titulo)}`,
      `DESCRIPTION:${esc(detalhe)}`,
      "BEGIN:VALARM",
      "TRIGGER:-PT30M",
      "ACTION:DISPLAY",
      `DESCRIPTION:${esc(titulo)}`,
      "END:VALARM",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");
    const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `palpito-${item.titulo.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").slice(0, 40)}.ics`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <div className="flex shrink-0 gap-2 text-xs">
      <a href={google} target="_blank" rel="noopener noreferrer" className="rounded-md px-2.5 py-1.5 text-[#C0CAC3] ring-1 ring-white/[0.12] transition hover:text-[#F2EFE6] hover:ring-white/30">
        {t.google}
      </a>
      <button type="button" onClick={baixarIcs} className="rounded-md px-2.5 py-1.5 text-[#C0CAC3] ring-1 ring-white/[0.12] transition hover:text-[#F2EFE6] hover:ring-white/30">
        {t.ics}
      </button>
    </div>
  );
}
