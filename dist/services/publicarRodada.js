"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.publicarEmbedRodada = publicarEmbedRodada;
exports.garantirEmbedRodadaPublicado = garantirEmbedRodadaPublicado;
exports.sincronizarBotoesRodada = sincronizarBotoesRodada;
exports.marcarRodadaFechadaNoCanal = marcarRodadaFechadaNoCanal;
const builders_1 = require("../embeds/builders");
const configService_1 = require("./configService");
const rodadaService_1 = require("./rodadaService");
const emojisTimes_1 = require("./emojisTimes");
async function publicarEmbedRodada(client, rodada, partidas, config, canalId) {
    const channel = await client.channels.fetch(canalId);
    if (!channel?.isSendable()) {
        throw new Error('Canal de palpites do Brasileirão inválido. Configure com `/config canal-palpites`.');
    }
    // Escudos dos times viram emojis do aplicativo (criados uma vez; se falhar, sai ⚽).
    await (0, emojisTimes_1.garantirEmojisTimes)(client, partidas);
    const cargoId = configService_1.configService.getCargoPalpitesId(config);
    const content = (0, builders_1.buildMensagemAberturaRodada)(rodada, partidas.length, config, cargoId);
    const embedBatches = (0, builders_1.packEmbedsForDiscordMessages)((0, builders_1.buildRodadaEmbeds)(rodada, partidas, config));
    const components = (0, builders_1.buildRodadaComponents)(rodada.id);
    const mentions = cargoId ? { roles: [cargoId] } : { parse: [] };
    const msg = await channel.send({
        content,
        embeds: embedBatches[0],
        components,
        allowedMentions: mentions,
    });
    for (let i = 1; i < embedBatches.length; i++) {
        await channel.send({ embeds: embedBatches[i] });
    }
    rodadaService_1.rodadaService.setPublicacaoRodada(rodada.id, canalId, msg.id);
}
async function mensagemRodadaExiste(client, rodada) {
    if (!rodada.message_id || !rodada.channel_id)
        return false;
    try {
        const channel = await client.channels.fetch(rodada.channel_id);
        if (!channel?.isTextBased())
            return false;
        await channel.messages.fetch(rodada.message_id);
        return true;
    }
    catch {
        return false;
    }
}
/** Publica o embed se ainda não existir (ou se a mensagem foi apagada); senão só atualiza botões. */
async function garantirEmbedRodadaPublicado(client, rodada, partidas, config, canalId) {
    if (partidas.length === 0) {
        throw new Error('Nenhuma partida cadastrada para publicar o embed da rodada.');
    }
    const tinhaMessageId = Boolean(rodada.message_id);
    const mensagemOk = await mensagemRodadaExiste(client, rodada);
    if (!mensagemOk) {
        await publicarEmbedRodada(client, rodada, partidas, config, canalId);
        return { publicado: true, republicado: tinhaMessageId };
    }
    await sincronizarBotoesRodada(client, rodada);
    return { publicado: false, republicado: false };
}
/** Garante botões corretos (Palpito CHZ/Fan Token · Pimentinhas · Grátis) na mensagem publicada da rodada. */
async function sincronizarBotoesRodada(client, rodada) {
    if (!rodada.message_id || !rodada.channel_id)
        return;
    try {
        const channel = await client.channels.fetch(rodada.channel_id);
        if (!channel?.isTextBased())
            return;
        const msg = await channel.messages.fetch(rodada.message_id);
        await msg.edit({
            components: (0, builders_1.buildRodadaComponents)(rodada.id),
        });
    }
    catch {
        // Mensagem apagada ou canal inacessível — ignora.
    }
}
/** Troca o embed da rodada por "fechada" e remove os botões. */
async function marcarRodadaFechadaNoCanal(client, rodada, config) {
    if (!rodada?.message_id || !rodada.channel_id)
        return;
    try {
        const channel = await client.channels.fetch(rodada.channel_id);
        if (!channel?.isTextBased())
            return;
        const msg = await channel.messages.fetch(rodada.message_id);
        await msg.edit({
            embeds: [(0, builders_1.buildRodadaFechadaEmbed)(rodada, config)],
            components: [],
        });
    }
    catch {
        // mensagem original pode ter sido apagada
    }
}
