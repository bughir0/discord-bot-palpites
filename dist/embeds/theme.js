"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.LEAGUE = exports.THEME = void 0;
exports.leagueBranding = leagueBranding;
exports.leagueBrandingForRodada = leagueBrandingForRodada;
exports.tituloRodada = tituloRodada;
exports.embedImageUrl = embedImageUrl;
exports.authorWithLeagueLogo = authorWithLeagueLogo;
/** Cores e identidade visual dos embeds. */
exports.THEME = {
    primary: '#5B4B8A',
    accent: '#D4C5A0',
};
/**
 * Logo opcional do campeonato no author do embed.
 * O thumbnail do Wikimedia (330px de SVG) e o CDN da API Futebol bloqueiam o
 * proxy do Discord -> ícone quebrado ao lado do título. Por padrão não usamos
 * ícone (o emoji 🏆 já fica no título). Para usar um logo, defina
 * LEAGUE_LOGO_URL no .env com um PNG/JPG HTTPS hospedado em local confiável
 * (ex.: cdn.discordapp.com ou o próprio site).
 */
const BRASILEIRAO_LOGO_PNG = (process.env.LEAGUE_LOGO_URL ?? '').trim() || undefined;
exports.LEAGUE = {
    nome: 'Brasileirão - Série A',
    temporada: '2026',
    label: 'Brasileirão - Série A 2026',
    logo: BRASILEIRAO_LOGO_PNG,
    emoji: '🏆',
};
function leagueBranding(_modalidade) {
    return exports.LEAGUE;
}
function leagueBrandingForRodada(_rodada) {
    return exports.LEAGUE;
}
function tituloRodada(rodada) {
    return `${rodada?.numero_rodada ?? '?'}ª RODADA`;
}
/** URL de imagem que o Discord consegue mostrar (HTTPS, não SVG, CDN acessível). */
function embedImageUrl(url) {
    if (!url || typeof url !== 'string')
        return undefined;
    const trimmed = url.trim();
    if (!/^https:\/\//i.test(trimmed))
        return undefined;
    if (/\.svg(\?|#|$)/i.test(trimmed))
        return undefined;
    if (trimmed.includes('cdn.api-futebol.com.br/campeonatos/escudos/'))
        return undefined;
    return trimmed;
}
function authorWithLeagueLogo(name, logo) {
    const iconURL = embedImageUrl(logo ?? exports.LEAGUE.logo);
    // Logos do Wikimedia quebram no proxy do Discord — ignora.
    if (iconURL && iconURL.includes('upload.wikimedia.org'))
        return { name };
    return iconURL ? { name, iconURL } : { name };
}
