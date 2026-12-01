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
const liga_1 = require("./liga");
const logger_1 = require("../utils/logger");
exports.publicarNosServidores = publicarNosServidores;
exports.publicarRodadaNoServidor = publicarRodadaNoServidor;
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
    const components = (0, builders_1.buildRodadaComponents)(rodada.id, { chz: liga_1.chzNoDiscord(liga_1.ligaId()) });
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
    await publicarNosServidores(client, rodada, partidas);
}
/** Publica a rodada no canal de palpites de UM servidor da liga (não o oficial). */
async function publicarRodadaNoServidor(client, rodada, partidas, guildId) {
    const config = configService_1.configService.getOrCreate(guildId);
    if (!config.canal_palpites_id)
        throw new Error('Configure o canal de palpites com `/servidor canais`.');
    const channel = await client.channels.fetch(config.canal_palpites_id);
    if (!channel?.isSendable() || channel.guildId !== guildId)
        throw new Error('Não consigo mandar mensagens no canal de palpites deste servidor.');
    const cargoId = config.cargo_palpites_id ?? null;
    const embedBatches = (0, builders_1.packEmbedsForDiscordMessages)((0, builders_1.buildRodadaEmbeds)(rodada, partidas, config));
    const msg = await channel.send({
        content: (0, builders_1.buildMensagemAberturaRodada)(rodada, partidas.length, config, cargoId),
        embeds: embedBatches[0],
        components: (0, builders_1.buildRodadaComponents)(rodada.id, { chz: liga_1.chzNoDiscord(guildId) }),
        allowedMentions: cargoId ? { roles: [cargoId] } : { parse: [] },
    });
    for (let i = 1; i < embedBatches.length; i++)
        await channel.send({ embeds: embedBatches[i] });
    liga_1.db().prepare(`INSERT INTO rodada_publicacoes (rodada_id, guild_id, channel_id, message_id) VALUES (?, ?, ?, ?)
      ON CONFLICT(rodada_id, guild_id) DO UPDATE SET channel_id = excluded.channel_id, message_id = excluded.message_id, fechada = 0`).run(rodada.id, guildId, channel.id, msg.id);
    return msg;
}
/** Leva a rodada aberta a todos os servidores com canal configurado que ainda não a receberam. */
async function publicarNosServidores(client, rodada, partidas) {
    if (!rodada || rodada.status !== 'aberta')
        return 0;
    partidas = partidas ?? rodadaService_1.rodadaService.getPartidasRodada(rodada.id);
    if (!partidas.length)
        return 0;
    const ja = new Set(liga_1.db().prepare(`SELECT guild_id FROM rodada_publicacoes WHERE rodada_id = ?`).all(rodada.id).map((r) => r.guild_id));
    let n = 0;
    for (const cfg of configService_1.configService.listServidoresComCanal()) {
        if (ja.has(cfg.guild_id) || !client.guilds.cache.has(cfg.guild_id))
            continue;
        try {
            await publicarRodadaNoServidor(client, rodada, partidas, cfg.guild_id);
            n++;
        }
        catch (e) {
            logger_1.log.once(`pub-rodada-${cfg.guild_id}-${rodada.id}`, 6 * 3600_000, 'warn', `Rodada ${rodada.numero_rodada}: não publiquei no servidor ${cfg.guild_id}: ${e?.message ?? e}`);
        }
    }
    return n;
}
/** Publicações da rodada fora do servidor oficial. */
function publicacoes(rodadaId) {
    return liga_1.db().prepare(`SELECT * FROM rodada_publicacoes WHERE rodada_id = ?`).all(rodadaId);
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
    await publicarNosServidores(client, rodada, partidas);
    return { publicado: false, republicado: false };
}
/** Garante botões corretos (Palpito CHZ/Fan Token · Pimentinhas · Grátis) na mensagem publicada da rodada. */
async function sincronizarBotoesRodada(client, rodada) {
    for (const p of publicacoes(rodada.id)) {
        try {
            const ch = await client.channels.fetch(p.channel_id);
            const m = await ch.messages.fetch(p.message_id);
            await m.edit({ components: (0, builders_1.buildRodadaComponents)(rodada.id, { chz: liga_1.chzNoDiscord(p.guild_id) }) });
        }
        catch { /* mensagem apagada */ }
    }
    if (!rodada.message_id || !rodada.channel_id)
        return;
    try {
        const channel = await client.channels.fetch(rodada.channel_id);
        if (!channel?.isTextBased())
            return;
        const msg = await channel.messages.fetch(rodada.message_id);
        await msg.edit({
            components: (0, builders_1.buildRodadaComponents)(rodada.id, { chz: liga_1.chzNoDiscord(liga_1.ligaId()) }),
        });
    }
    catch {
        // Mensagem apagada ou canal inacessível — ignora.
    }
}
/** Troca o embed da rodada por "fechada" e remove os botões (no oficial e em todos os servidores). */
async function marcarRodadaFechadaNoCanal(client, rodada, config) {
    if (rodada?.id) {
        for (const p of publicacoes(rodada.id).filter((x) => !x.fechada)) {
            try {
                const ch = await client.channels.fetch(p.channel_id);
                const m = await ch.messages.fetch(p.message_id);
                await m.edit({ embeds: [(0, builders_1.buildRodadaFechadaEmbed)(rodada, configService_1.configService.getOrCreate(p.guild_id))], components: [] });
            }
            catch { /* mensagem apagada */ }
            liga_1.db().prepare(`UPDATE rodada_publicacoes SET fechada = 1 WHERE rodada_id = ? AND guild_id = ?`).run(rodada.id, p.guild_id);
        }
    }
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
/**
 * Reescreve o texto da mensagem da rodada aberta (oficial e servidores) com o modelo atual.
 * Usado ao ligar o bot, para mensagens publicadas por uma versão anterior (ex.: texto de CHZ fora do servidor do CHZ).
 */
async function atualizarTextoRodada(client, rodada) {
    if (!rodada || rodada.status !== 'aberta')
        return 0;
    const partidas = rodadaService_1.rodadaService.getPartidasRodada(rodada.id);
    if (!partidas.length)
        return 0;
    const alvos = publicacoes(rodada.id).filter((p) => !p.fechada).map((p) => ({ guildId: p.guild_id, channelId: p.channel_id, messageId: p.message_id }));
    if (rodada.message_id && rodada.channel_id)
        alvos.push({ guildId: rodada.guild_id, channelId: rodada.channel_id, messageId: rodada.message_id });
    let n = 0;
    for (const a of alvos) {
        try {
            const config = configService_1.configService.getOrCreate(a.guildId);
            const lotes = (0, builders_1.packEmbedsForDiscordMessages)((0, builders_1.buildRodadaEmbeds)(rodada, partidas, config));
            if (lotes.length !== 1)
                continue; // rodada em várias mensagens: deixa como está
            const ch = await client.channels.fetch(a.channelId);
            const m = await ch.messages.fetch(a.messageId);
            const cargoId = a.guildId === liga_1.ligaId() ? configService_1.configService.getCargoPalpitesId(config) : config.cargo_palpites_id ?? null;
            await m.edit({
                content: (0, builders_1.buildMensagemAberturaRodada)(rodada, partidas.length, config, cargoId),
                embeds: lotes[0],
                components: (0, builders_1.buildRodadaComponents)(rodada.id, { chz: liga_1.chzNoDiscord(a.guildId) }),
                allowedMentions: { parse: [] },
            });
            n++;
        }
        catch { /* mensagem apagada ou sem acesso */ }
    }
    return n;
}
exports.atualizarTextoRodada = atualizarTextoRodada;
