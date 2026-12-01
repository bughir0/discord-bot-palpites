"use strict";
/**
 * Palpito CHZ/Fan Token só no site (decisão de 01/12/2026).
 *
 * No Discord não há mais CHZ para os membros: sem botão na rodada, sem /chz apostar, depositar,
 * carteira, confirmar, sacar ou historico, e sem os botões do painel. Tudo isso fica no site de palpites
 * (aba CHZ/Fan Token e "Conta CHZ"). No Discord ficam só as ferramentas da equipe: /chz admin, /chz painel
 * (agora aponta para o site) e os botões de pagar/recusar saque no canal de logs.
 * Para voltar a ter CHZ no Discord: CHZ_DISCORD=1 no .env.
 */
Object.defineProperty(exports, "__esModule", { value: true });
const config_1 = require("../config");
const soNoSite = () => process.env.CHZ_DISCORD !== '1';
/** Link da conta CHZ no site de palpites (null sem PUBLIC_SITE_URL). */
const urlSite = () => (config_1.env.publicSiteUrl ? `${config_1.env.publicSiteUrl}/palpites#conta-chz` : null);
const MSG = () => {
    const url = urlSite();
    return '💰 O **Palpito CHZ/Fan Token** agora fica **só no site**' + (url ? `: ${url}` : '.') + '\n' +
        'Lá você aposta, deposita, vê o saldo e o histórico e saca, entrando com a mesma conta do Discord. ' +
        'Aqui no Discord seguem o Palpito Grátis e o Palpito Pimentinhas.';
};
Object.assign(exports, { soNoSite, urlSite, MSG });
