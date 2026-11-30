import { TEXTOS, type Idioma } from './textos';

const TZ = 'America/Sao_Paulo';

export function diaLongo(iso: string | null, idioma: Idioma = 'pt') {
  if (!iso) return TEXTOS[idioma].dataADefinir;
  return new Date(iso).toLocaleDateString(TEXTOS[idioma].locale, { weekday: 'long', day: '2-digit', month: 'long', timeZone: TZ });
}
export function hora(iso: string | null, idioma: Idioma = 'pt') {
  if (!iso) return '--:--';
  return new Date(iso).toLocaleTimeString(TEXTOS[idioma].locale, { hour: idioma === 'en' ? 'numeric' : '2-digit', minute: '2-digit', timeZone: TZ });
}
export function chaveDia(iso: string | null) {
  if (!iso) return 'sem-data';
  return new Date(iso).toLocaleDateString('en-CA', { timeZone: TZ });
}
export function sigla(nome: string) {
  const limpo = nome.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z ]/g, '').trim();
  const partes = limpo.split(/\s+/);
  return (partes.length > 1 ? partes[0].slice(0, 2) + partes[1][0] : limpo.slice(0, 3)).toUpperCase();
}
/** Cor estável por time (para o escudo de reserva quando não há imagem). */
export function corTime(nome: string) {
  let h = 0;
  for (const c of nome) h = (h * 31 + c.charCodeAt(0)) % 360;
  return `hsl(${h} 45% 38%)`;
}
export function contagem(ms: number, idioma: Idioma = 'pt') {
  if (ms <= 0) return TEXTOS[idioma].agora;
  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  if (d > 0) return `${d}d ${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m`;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}
export function diaCurto(iso: string | null, idioma: Idioma = 'pt') {
  if (!iso) return TEXTOS[idioma].semData;
  const d = new Date(iso);
  if (idioma === 'en') {
    // "Mon 30" (o en-US sozinho daria "30 Mon").
    const semana = d.toLocaleDateString('en-US', { weekday: 'short', timeZone: TZ });
    const dia = d.toLocaleDateString('en-US', { day: '2-digit', timeZone: TZ });
    return `${semana} ${dia}`;
  }
  const s = d.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', timeZone: TZ }).replace('.', '');
  return s.charAt(0).toUpperCase() + s.slice(1);
}
