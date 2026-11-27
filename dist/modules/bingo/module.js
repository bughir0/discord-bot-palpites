"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.bingoModule = void 0;
const cron = require("node-cron");
const discord_js_1 = require("discord.js");
const discord_admin_1 = require("../../utils/discord-admin");
const builders_1 = require("../../embeds/builders");
const helpers_1 = require("../../utils/helpers");
const logger_1 = require("../../utils/logger");
const maintenanceMode_1 = require("../../services/maintenanceMode");
const client_log_1 = require("../points/client-log");
const store_1 = require("../points/store");
const store_2 = require("./store");
const BINGO_COLOR = 0xf0b429;
const MAX_BUY_PER_REQUEST = 20;
function isStaff(interaction) {
    const member = interaction.member;
    if (!member || !('permissions' in member))
        return false;
    if ((0, discord_admin_1.isSiteAdmin)(member))
        return true;
    const perms = member.permissions;
    if (typeof perms === 'string')
        return false;
    return perms.has(discord_js_1.PermissionFlagsBits.ModerateMembers) ||
        perms.has(discord_js_1.PermissionFlagsBits.ManageEvents);
}
function parseBingoId(customId, prefix) {
    if (!customId.startsWith(prefix))
        return null;
    const id = Number(customId.slice(prefix.length));
    return Number.isInteger(id) && id > 0 ? id : null;
}
function formatFicha(n, total) {
    const w = String(total || n).length;
    return String(n).padStart(w, '0');
}
function formatFichaList(numbers, total, limit = 30) {
    if (!numbers.length)
        return '_Nenhuma._';
    const shown = numbers.slice(0, limit).map((n) => `**${formatFicha(n, total)}**`);
    const extra = numbers.length - shown.length;
    return extra > 0 ? `${shown.join(', ')} _+${extra}_` : shown.join(', ');
}
function formatBuyers(buyers, ticketCount, limit = 12) {
    if (buyers.length === 0)
        return '_Nenhuma ficha vendida ainda._';
    const shown = buyers.slice(0, limit).map((b) => {
        const q = b.qty === 1 ? '1 ficha' : `${b.qty} fichas`;
        return `<@${b.user_id}> · ${q}`;
    });
    const extra = buyers.length - shown.length;
    return extra > 0 ? `${shown.join('\n')}\n_+${extra} jogador(es)_` : shown.join('\n');
}
function soldCountOf(bingo) {
    return (0, store_2.countSoldTickets)(bingo.id);
}
function buildBingoEmbed(bingo, buyers) {
    const sold = buyers.reduce((n, b) => n + b.qty, 0);
    const total = bingo.ticket_count || 0;
    const restam = Math.max(0, total - sold);
    const embed = new discord_js_1.EmbedBuilder()
        .setColor(BINGO_COLOR)
        .setTimestamp();
    if (bingo.status === 'open') {
        const esgotado = total > 0 && restam === 0;
        embed
            .setTitle(`🎱 ${bingo.title}`)
            .setDescription((bingo.description ? `${bingo.description}\n\n` : '') +
            `Compre **fichas numeradas** com pontos da carteira. As fichas são **limitadas**.\n` +
            `No horário do sorteio o **bot escolhe sozinho 1 ficha comprada**. Só **1 vencedor** leva o prêmio.`)
            .addFields({ name: '🎫 Fichas', value: esgotado
                ? `**Esgotadas** · ${sold}/${total}`
                : `**${sold}/${total}** vendidas\nRestam **${restam}**`, inline: true }, { name: '🌶️ Preço', value: `**${bingo.entry_cost}** pts / ficha`, inline: true }, { name: '🏆 Prêmio', value: `**${bingo.prize}** pts`, inline: true }, { name: '🗓️ Periodicidade', value: bingo.period === 'weekly' ? '**Semanal**' : '**Mensal**', inline: true }, { name: '📅 Sorteio automático', value: bingo.draw_at
                ? (0, helpers_1.formatDiscordTimestampFull)(bingo.draw_at)
                : (bingo.period === 'weekly' ? 'Domingo, 20h' : 'Fim do mês, 20h'), inline: false }, { name: '👥 Quem comprou', value: formatBuyers(buyers, total).slice(0, 1024) })
            .setFooter({ text: `Bingo #${bingo.id} · bot sorteia sozinho · 1 número = 1 chance` });
    }
    else if (bingo.status === 'finished') {
        const winningLabel = bingo.winning_number != null
            ? `**${formatFicha(bingo.winning_number, total)}**`
            : '—';
        embed
            .setTitle(`🏆 ${bingo.title} — sorteado`)
            .setDescription(`O bot sorteou sozinho a ficha ${winningLabel}. Um único vencedor levou **${bingo.prize} pts**.`)
            .addFields({ name: '🎫 Ficha sorteada', value: winningLabel, inline: true }, { name: '🏆 Vencedor', value: bingo.winner_id ? `<@${bingo.winner_id}>` : '—', inline: true }, { name: '💰 Prêmio', value: `**${bingo.prize}** pts`, inline: true }, { name: '🎫 Vendidas', value: `**${sold}/${total}**`, inline: true }, { name: '👥 Apostadores', value: formatBuyers(buyers, total, 20).slice(0, 1024) })
            .setFooter({ text: `Bingo #${bingo.id}` });
    }
    else {
        embed
            .setTitle(`⛔ ${bingo.title} — cancelado`)
            .setDescription('Bingo cancelado. Os pontos gastos nas fichas foram **devolvidos**.')
            .addFields({ name: '👥 Reembolsos', value: `**${buyers.length}** jogador(es)` })
            .setFooter({ text: `Bingo #${bingo.id}` });
    }
    return embed;
}
function buildOpenComponents(bingo, sold) {
    const total = bingo.ticket_count || 0;
    const soldOut = total > 0 && sold >= total;
    return [
        new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.ButtonBuilder()
            .setCustomId(`bingo:buy:${bingo.id}`)
            .setLabel(soldOut ? 'Esgotado' : 'Comprar ficha')
            .setStyle(discord_js_1.ButtonStyle.Success)
            .setEmoji('🎫')
            .setDisabled(soldOut), new discord_js_1.ButtonBuilder()
            .setCustomId(`bingo:rand:${bingo.id}`)
            .setLabel('Número da sorte')
            .setStyle(discord_js_1.ButtonStyle.Primary)
            .setEmoji('🎲')
            .setDisabled(soldOut), new discord_js_1.ButtonBuilder()
            .setCustomId(`bingo:mine:${bingo.id}`)
            .setLabel('Minhas fichas')
            .setStyle(discord_js_1.ButtonStyle.Secondary)
            .setEmoji('📋')),
        // "Cancelar bingo" saiu da mensagem pública (só a staff podia usar): agora é /bingo cancelar.
    ];
}
function buildCancelConfirm(bingoId) {
    return new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.ButtonBuilder()
        .setCustomId(`bingo:cancel-yes:${bingoId}`)
        .setLabel('Sim, cancelar e reembolsar')
        .setStyle(discord_js_1.ButtonStyle.Danger), new discord_js_1.ButtonBuilder()
        .setCustomId(`bingo:cancel-no:${bingoId}`)
        .setLabel('Não')
        .setStyle(discord_js_1.ButtonStyle.Secondary));
}
function buildPurchaseEmbed(result) {
    const total = result.bingo.ticket_count;
    return new discord_js_1.EmbedBuilder()
        .setColor(BINGO_COLOR)
        .setTitle('🎫 Ficha(s) comprada(s)!')
        .setDescription(`Você levou ${result.numbers.length === 1
        ? `a ficha **${formatFicha(result.numbers[0], total)}**`
        : `as fichas ${formatFichaList(result.numbers, total)}`}.\n` +
        `**−${result.price} pts** da carteira.\n` +
        `Saldo agora: **${result.saldo} pts**\n` +
        `Suas fichas: ${formatFichaList(result.mine.map((t) => t.number), total)}\n` +
        `Vendidas: **${result.sold}/${total}**`);
}
async function refreshBingoMessage(client, bingo, buyers) {
    if (!bingo.channel_id || !bingo.message_id)
        return;
    try {
        const channel = await client.channels.fetch(bingo.channel_id);
        if (!channel?.isTextBased() || channel.isDMBased())
            return;
        const msg = await channel.messages.fetch(bingo.message_id);
        const open = bingo.status === 'open';
        const sold = buyers.reduce((n, b) => n + b.qty, 0);
        await msg.edit({
            embeds: [buildBingoEmbed(bingo, buyers)],
            components: open ? buildOpenComponents(bingo, sold) : [],
        });
    }
    catch {
        // mensagem apagada — ignora
    }
}
function staffError(message) {
    return { embeds: [(0, builders_1.buildErrorEmbed)(message)], flags: discord_js_1.MessageFlags.Ephemeral };
}
async function replyError(interaction, message) {
    const payload = {
        embeds: [(0, builders_1.buildErrorEmbed)(message)],
        flags: discord_js_1.MessageFlags.Ephemeral,
    };
    if (interaction.replied || interaction.deferred) {
        await interaction.followUp(payload);
        return;
    }
    await interaction.reply(payload);
}
function parseNumberList(raw) {
    return String(raw)
        .split(/[,;\s]+/)
        .map((s) => s.trim())
        .filter(Boolean)
        .map((s) => Number.parseInt(s, 10));
}
function resolveOpenBingo(interaction, bingoIdOption) {
    if (bingoIdOption) {
        const bingo = (0, store_2.getBingoById)(bingoIdOption);
        if (!bingo || bingo.guild_id !== interaction.guildId)
            throw new Error('Bingo não encontrado neste servidor.');
        if (bingo.status !== 'open')
            throw new Error('Este bingo já foi encerrado.');
        return bingo;
    }
    const bingo = (0, store_2.getOpenBingoInGuild)(interaction.guildId);
    if (!bingo)
        throw new Error('Não há bingo aberto. Use `/bingo iniciar`.');
    return bingo;
}
async function publishDraw(client, result, endedById) {
    await refreshBingoMessage(client, result.bingo, result.buyers);
    const channel = await client.channels.fetch(result.bingo.channel_id).catch(() => null);
    if (channel?.isSendable()) {
        const total = result.bingo.ticket_count;
        await channel.send({
            content: `<@${result.winning.user_id}>`,
            embeds: [
                new discord_js_1.EmbedBuilder()
                    .setColor(BINGO_COLOR)
                    .setTitle(`🎰 Sorteio do bingo ${(0, store_2.periodLabel)(result.bingo.period)}`)
                    .setDescription(`O bot sorteou sozinho a ficha **${formatFicha(result.winning.number, total)}**.\n` +
                    `<@${result.winning.user_id}> é o **único vencedor** e recebeu **${result.prize} pts**.\n` +
                    `Saldo atual: **${result.winnerSaldo} pts**.`)
                    .addFields({ name: '🎫 Vendidas', value: `**${result.tickets.length}/${total}**`, inline: true }, { name: '🎱 Bingo', value: result.bingo.title, inline: true })
                    .setTimestamp(),
            ],
        });
    }
    await (0, client_log_1.postCoLog)(client, 'Bingo sorteado', `#${result.bingo.id} · ${(0, store_2.periodLabel)(result.bingo.period)} · ficha **${result.winning.number}** · prêmio **${result.prize} pts** → <@${result.winning.user_id}>` +
        (endedById ? `\nPor <@${endedById}>` : '\nSorteio automático pelo bot'));
}
async function runDueDraws(client) {
    if ((0, maintenanceMode_1.isMaintenanceActive)())
        return;
    const due = (0, store_2.listDueBingos)();
    for (const bingo of due) {
        try {
            const sold = (0, store_2.countSoldTickets)(bingo.id);
            if (sold === 0) {
                const result = (0, store_2.cancelBingo)(bingo.id, 'auto');
                await refreshBingoMessage(client, result.bingo, []);
                const channel = await client.channels.fetch(bingo.channel_id).catch(() => null);
                if (channel?.isSendable()) {
                    await channel.send({
                        embeds: [
                            new discord_js_1.EmbedBuilder()
                                .setColor(BINGO_COLOR)
                                .setTitle('🎱 Bingo encerrado')
                                .setDescription(`Ninguém comprou ficha em **${bingo.title}**. O sorteio ${(0, store_2.periodLabel)(bingo.period)} foi encerrado sem vencedor.`),
                        ],
                    });
                }
                logger_1.log.info(`[bingo] #${bingo.id} encerrado sem fichas vendidas`);
                continue;
            }
            const result = (0, store_2.drawBingo)(bingo.id, 'auto');
            await publishDraw(client, result, null);
            logger_1.log.info(`[bingo] Sorteio automático #${bingo.id} → ficha ${result.winning.number} / <@${result.winning.user_id}>`);
        }
        catch (error) {
            const code = error && error.code;
            if (code === 'CLOSED' || code === 'EMPTY')
                continue;
            logger_1.log.error(`[bingo] Falha no sorteio automático #${bingo.id}:`, error);
        }
    }
}
const bingoCommand = {
    data: new discord_js_1.SlashCommandBuilder()
        .setName('bingo')
        .setDescription('Bingo de fichas: semanal ou mensal, 1 prêmio, sorteio automático pelo bot')
        .addSubcommand((sub) => sub
        .setName('iniciar')
        .setDescription('Abre um bingo semanal ou mensal (moderadores)')
        .addStringOption((o) => o
        .setName('periodo')
        .setDescription('Semanal (domingo 20h) ou mensal (último dia do mês 20h)')
        .setRequired(true)
        .addChoices({ name: 'Semanal', value: 'weekly' }, { name: 'Mensal', value: 'monthly' }))
        .addIntegerOption((o) => o.setName('preco').setDescription('Pontos cobrados por ficha').setRequired(true).setMinValue(1).setMaxValue(1_000_000))
        .addIntegerOption((o) => o.setName('fichas').setDescription('Quantidade de fichas (padrão: 200)').setMinValue(2).setMaxValue(1000))
        .addIntegerOption((o) => o.setName('premio').setDescription('Prêmio do único vencedor (padrão: 2500)').setMinValue(1).setMaxValue(10_000_000))
        .addStringOption((o) => o.setName('titulo').setDescription('Título (opcional)').setMaxLength(80))
        .addStringOption((o) => o.setName('descricao').setDescription('Texto extra no embed (opcional)').setMaxLength(400)))
        .addSubcommand((sub) => sub
        .setName('cancelar')
        .setDescription('Cancela o bingo aberto e devolve os pontos das fichas (moderadores)'))
        .addSubcommand((sub) => sub
        .setName('minhas-fichas')
        .setDescription('Mostra as fichas que você comprou neste bingo'))
        .addSubcommand((sub) => sub
        .setName('ver')
        .setDescription('Mostra o bingo aberto')),
    execute: async (interaction) => {
        if (!interaction.guildId || !interaction.channelId)
            return;
        const sub = interaction.options.getSubcommand(true);
        if (sub === 'iniciar') {
            if (!isStaff(interaction)) {
                await interaction.reply(staffError('Apenas moderadores podem abrir o bingo.'));
                return;
            }
            const existing = (0, store_2.getOpenBingoInGuild)(interaction.guildId);
            if (existing) {
                await interaction.reply(staffError(`Já existe um bingo aberto neste servidor (**#${existing.id}**). Cancele antes de abrir outro.`));
                return;
            }
            const period = interaction.options.getString('periodo', true) === 'weekly' ? 'weekly' : 'monthly';
            const preco = interaction.options.getInteger('preco', true);
            const fichas = interaction.options.getInteger('fichas') ?? 200;
            const premio = interaction.options.getInteger('premio') ?? 2500;
            const drawAt = (0, store_2.defaultDrawAtIso)(period);
            const titulo = interaction.options.getString('titulo') ?? (0, store_2.titleFromPeriod)(period, drawAt);
            const descricao = interaction.options.getString('descricao');
            // Confere o canal antes de criar: senão sobrava um bingo "aberto" sem mensagem.
            const canalAlvo = interaction.channel;
            if (!canalAlvo || !canalAlvo.isSendable()) {
                await interaction.reply(staffError('Não consigo enviar mensagem neste canal.'));
                return;
            }
            const bingo = (0, store_2.createBingo)({
                guildId: interaction.guildId,
                channelId: interaction.channelId,
                hostId: interaction.user.id,
                ticketPrice: preco,
                ticketCount: fichas,
                prize: premio,
                title: titulo,
                description: descricao,
                drawAt,
                period,
            });
            const channel = interaction.channel;
            if (!channel || !channel.isSendable()) {
                await interaction.reply(staffError('Não consigo enviar mensagem neste canal.'));
                return;
            }
            let msg;
            try {
                msg = await channel.send({
                    embeds: [buildBingoEmbed(bingo, [])],
                    components: buildOpenComponents(bingo, 0),
                });
            }
            catch (error) {
                (0, store_2.cancelBingo)(bingo.id, interaction.user.id);
                await interaction.reply(staffError('Não consegui publicar o bingo neste canal (permissão de enviar mensagens ou embeds?). Nada foi criado.'));
                return;
            }
            (0, store_2.setBingoMessage)(bingo.id, msg.id);
            const quando = period === 'weekly'
                ? 'no **próximo domingo às 20h** (Brasília)'
                : 'no **último dia do mês às 20h** (Brasília)';
            await interaction.reply({
                embeds: [
                    (0, builders_1.buildSuccessEmbed)(`🎱 Bingo ${(0, store_2.periodLabel)(period)} aberto`, `**${fichas}** fichas · **${preco} pts** cada · prêmio **${premio} pts**\n` +
                        `Sorteio automático ${quando}: ${(0, helpers_1.formatDiscordTimestampFull)(drawAt)}\n` +
                        `O bot escolhe o ganhador sozinho — moderador não precisa sortear.`),
                ],
                flags: discord_js_1.MessageFlags.Ephemeral,
            });
            await (0, client_log_1.postCoLog)(interaction.client, `Bingo ${(0, store_2.periodLabel)(period)} iniciado`, `**${titulo}** (#${bingo.id})\n${fichas} fichas · ${preco} pts · prêmio ${premio} pts\nSorteio automático ${drawAt}\nCanal <#${interaction.channelId}>\nPor <@${interaction.user.id}>`);
            return;
        }
        if (sub === 'minhas-fichas' || sub === 'ver') {
            const open = (0, store_2.getOpenBingoInGuild)(interaction.guildId);
            if (!open) {
                await interaction.reply({
                    embeds: [(0, builders_1.buildErrorEmbed)('Não há bingo aberto no momento.')],
                    flags: discord_js_1.MessageFlags.Ephemeral,
                });
                return;
            }
            if (sub === 'ver') {
                const buyers = (0, store_2.listBuyers)(open.id);
                const sold = buyers.reduce((n, b) => n + b.qty, 0);
                await interaction.reply({
                    embeds: [buildBingoEmbed(open, buyers)],
                    components: buildOpenComponents(open, sold).slice(0, 1),
                    flags: discord_js_1.MessageFlags.Ephemeral,
                });
                return;
            }
            const mine = (0, store_2.listUserTickets)(open.id, interaction.user.id);
            await interaction.reply({
                embeds: [
                    new discord_js_1.EmbedBuilder()
                        .setColor(BINGO_COLOR)
                        .setTitle('📋 Suas fichas')
                        .setDescription(mine.length === 0
                        ? 'Você ainda não comprou ficha neste bingo.\nClique em **Comprar ficha** ou **Número da sorte** na mensagem do bingo.'
                        : `Você tem **${mine.length}** ficha(s): ${formatFichaList(mine.map((t) => t.number), open.ticket_count)}\n` +
                            `Cada uma é uma chance no sorteio automático de **${open.prize} pts**.`),
                ],
                flags: discord_js_1.MessageFlags.Ephemeral,
            });
            return;
        }
        if (!isStaff(interaction)) {
            await interaction.reply(staffError('Apenas moderadores podem gerenciar o bingo.'));
            return;
        }
        try {
            const bingo = resolveOpenBingo(interaction);
            if (sub === 'cancelar') {
                // Mesma confirmação do botão: cancelar devolve pontos e não tem volta.
                await handleCancelPrompt(interaction, bingo.id);
                return;
            }
            await interaction.reply(staffError('Subcomando desconhecido. Use `/bingo cancelar`.'));
        }
        catch (error) {
            const message = error instanceof Error ? error.message : 'Erro desconhecido';
            await interaction.reply(staffError(message));
        }
    },
};
async function handleBuyPrompt(interaction, bingoId) {
    const bingo = (0, store_2.getBingoById)(bingoId);
    if (!bingo || bingo.status !== 'open' || !bingo.ticket_count) {
        await replyError(interaction, 'Este bingo não está mais aberto.');
        return;
    }
    const sold = soldCountOf(bingo);
    if (sold >= bingo.ticket_count) {
        await replyError(interaction, 'Todas as fichas já foram vendidas.');
        return;
    }
    const hint = (0, store_2.sampleAvailableNumbers)(bingo, 6).map((n) => formatFicha(n, bingo.ticket_count)).join(', ');
    const modal = new discord_js_1.ModalBuilder()
        .setCustomId(`bingo:buy-modal:${bingoId}`)
        .setTitle(`Comprar ficha (1–${bingo.ticket_count})`);
    const input = new discord_js_1.TextInputBuilder()
        .setCustomId('numeros')
        .setLabel(`Números (até ${MAX_BUY_PER_REQUEST} por vez)`)
        .setStyle(discord_js_1.TextInputStyle.Short)
        .setPlaceholder(hint ? `Ex: ${hint}` : 'Ex: 7 ou 7, 15, 42')
        .setRequired(true)
        .setMaxLength(80);
    modal.addComponents(new discord_js_1.ActionRowBuilder().addComponents(input));
    await interaction.showModal(modal);
}
async function handleBuyModal(interaction, bingoId) {
    const raw = interaction.fields.getTextInputValue('numeros');
    const numbers = parseNumberList(raw);
    await interaction.deferReply({ flags: discord_js_1.MessageFlags.Ephemeral });
    try {
        const result = (0, store_2.buyTickets)(bingoId, interaction.user.id, interaction.user.username, numbers);
        await refreshBingoMessage(interaction.client, result.bingo, result.buyers);
        await interaction.editReply({ embeds: [buildPurchaseEmbed(result)] });
    }
    catch (error) {
        await interaction.editReply({
            embeds: [(0, builders_1.buildErrorEmbed)(buyErrorMessage(error, bingoId, interaction.user.id))],
        });
    }
}
async function handleRandom(interaction, bingoId) {
    await interaction.deferReply({ flags: discord_js_1.MessageFlags.Ephemeral });
    try {
        const result = (0, store_2.buyRandomTickets)(bingoId, interaction.user.id, interaction.user.username, 1);
        await refreshBingoMessage(interaction.client, result.bingo, result.buyers);
        await interaction.editReply({ embeds: [buildPurchaseEmbed(result)] });
    }
    catch (error) {
        await interaction.editReply({
            embeds: [(0, builders_1.buildErrorEmbed)(buyErrorMessage(error, bingoId, interaction.user.id))],
        });
    }
}
function buyErrorMessage(error, bingoId, userId) {
    const code = error && error.code;
    const bingo = (0, store_2.getBingoById)(bingoId);
    if (code === 'INSUFFICIENT_FUNDS') {
        const saldo = (0, store_1.getSaldo)(userId);
        const preco = bingo?.entry_cost ?? 0;
        return `Saldo insuficiente. Cada ficha custa **${preco} pts** e você tem **${saldo} pts**.`;
    }
    return error instanceof Error ? error.message : 'Não foi possível comprar a ficha.';
}
async function handleMine(interaction, bingoId) {
    const bingo = (0, store_2.getBingoById)(bingoId);
    if (!bingo) {
        await replyError(interaction, 'Bingo não encontrado.');
        return;
    }
    const mine = (0, store_2.listUserTickets)(bingoId, interaction.user.id);
    await interaction.reply({
        embeds: [
            new discord_js_1.EmbedBuilder()
                .setColor(BINGO_COLOR)
                .setTitle('📋 Suas fichas')
                .setDescription(mine.length === 0
                ? 'Você ainda não comprou ficha neste bingo.'
                : `Você tem **${mine.length}** ficha(s): ${formatFichaList(mine.map((t) => t.number), bingo.ticket_count)}`),
        ],
        flags: discord_js_1.MessageFlags.Ephemeral,
    });
}
async function handleDraw(interaction, _bingoId) {
    await replyError(interaction, 'O sorteio é **automático**: o bot escolhe o ganhador sozinho no horário marcado. Moderador não precisa (nem pode) escolher.');
}
async function handleCancelPrompt(interaction, bingoId) {
    if (!isStaff(interaction)) {
        await interaction.reply(staffError('Apenas moderadores podem cancelar.'));
        return;
    }
    const bingo = (0, store_2.getBingoById)(bingoId);
    if (!bingo || bingo.status !== 'open') {
        await interaction.reply(staffError('Este bingo não está mais aberto.'));
        return;
    }
    const sold = soldCountOf(bingo);
    await interaction.reply({
        embeds: [
            new discord_js_1.EmbedBuilder()
                .setColor(0xed4245)
                .setTitle('Cancelar bingo?')
                .setDescription(sold === 0
                ? 'Nenhuma ficha vendida. Pode cancelar sem reembolso.'
                : `**${sold}** ficha(s) serão reembolsadas a **${bingo.entry_cost} pts** cada.`),
        ],
        components: [buildCancelConfirm(bingoId)],
        flags: discord_js_1.MessageFlags.Ephemeral,
    });
}
async function handleCancelYes(interaction, bingoId) {
    if (!isStaff(interaction)) {
        await interaction.reply(staffError('Apenas moderadores podem cancelar.'));
        return;
    }
    try {
        const result = (0, store_2.cancelBingo)(bingoId, interaction.user.id);
        await refreshBingoMessage(interaction.client, result.bingo, (0, store_2.listBuyers)(bingoId));
        await interaction.update({
            embeds: [
                (0, builders_1.buildSuccessEmbed)('Bingo cancelado', result.refunded === 0
                    ? 'Ninguém tinha comprado ficha.'
                    : `Devolvidos **${result.entryCost} pts** por ficha para **${result.refunded}** jogador(es).`),
            ],
            components: [],
        });
        await (0, client_log_1.postCoLog)(interaction.client, 'Bingo cancelado', `#${bingoId} · ${result.refunded} reembolso(s)\nPor <@${interaction.user.id}>`);
    }
    catch (error) {
        const message = error instanceof Error ? error.message : 'Erro desconhecido';
        await replyError(interaction, message);
    }
}
async function handleLegacyJoin(interaction) {
    await replyError(interaction, 'Este bingo antigo não vale mais. Um moderador precisa **cancelar** e abrir um bingo novo com `/bingo iniciar`.');
}
exports.bingoModule = {
    id: 'bingo',
    label: 'Bingo (semanal/mensal)',
    commands: [bingoCommand],
    onReady: (client) => {
        cron.schedule('*/15 * * * *', () => void runDueDraws(client), { timezone: 'America/Sao_Paulo' });
        const kickoff = () => void runDueDraws(client);
        if (client.isReady())
            kickoff();
        else
            client.once(discord_js_1.Events.ClientReady, kickoff);
        logger_1.log.info('[bingo] Bingo ativo (sorteio automático: semanal = domingo 20h / mensal = fim do mês 20h Brasília)');
    },
    handleInteraction: async (interaction) => {
        if (interaction.isModalSubmit()) {
            const buyModal = parseBingoId(interaction.customId, 'bingo:buy-modal:');
            if (buyModal != null) {
                await handleBuyModal(interaction, buyModal);
                return true;
            }
            return false;
        }
        if (interaction.isButton()) {
            const buyId = parseBingoId(interaction.customId, 'bingo:buy:');
            if (buyId != null) {
                await handleBuyPrompt(interaction, buyId);
                return true;
            }
            const randId = parseBingoId(interaction.customId, 'bingo:rand:');
            if (randId != null) {
                await handleRandom(interaction, randId);
                return true;
            }
            const mineId = parseBingoId(interaction.customId, 'bingo:mine:');
            if (mineId != null) {
                await handleMine(interaction, mineId);
                return true;
            }
            const drawId = parseBingoId(interaction.customId, 'bingo:draw:');
            if (drawId != null) {
                await handleDraw(interaction, drawId);
                return true;
            }
            const joinId = parseBingoId(interaction.customId, 'bingo:join:');
            if (joinId != null) {
                await handleLegacyJoin(interaction);
                return true;
            }
            const pickId = parseBingoId(interaction.customId, 'bingo:pick:');
            if (pickId != null) {
                await handleLegacyJoin(interaction);
                return true;
            }
            const cancelId = parseBingoId(interaction.customId, 'bingo:cancel:');
            if (cancelId != null && !interaction.customId.startsWith('bingo:cancel-')) {
                await handleCancelPrompt(interaction, cancelId);
                return true;
            }
            const cancelYes = parseBingoId(interaction.customId, 'bingo:cancel-yes:');
            if (cancelYes != null) {
                await handleCancelYes(interaction, cancelYes);
                return true;
            }
            if (interaction.customId.startsWith('bingo:cancel-no:')) {
                await interaction.update({ content: 'Cancelamento abortado.', embeds: [], components: [] });
                return true;
            }
            return false;
        }
        if (interaction.isUserSelectMenu() && interaction.customId.startsWith('bingo:')) {
            await handleLegacyJoin(interaction);
            return true;
        }
        return false;
    },
    onMessage: async (_message) => { },
};
