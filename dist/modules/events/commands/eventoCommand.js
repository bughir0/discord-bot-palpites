"use strict";
/** Eventos com finalização em andamento (trava contra comando duplicado). */
const finalizando = new Set();
Object.defineProperty(exports, "__esModule", { value: true });
exports.handleEventoCommand = handleEventoCommand;
const promises_1 = require("node:timers/promises");
const discord_js_1 = require("discord.js");
const permissions_1 = require("../utils/permissions");
const embedResponse_1 = require("../utils/embedResponse");
const purgeDataButtonHandler_1 = require("../interactions/purgeDataButtonHandler");
const embeds_1 = require("../utils/embeds");
const participation_service_1 = require("../services/participation.service");
const text_1 = require("../utils/text");
const rewards_1 = require("../../points/rewards");
const googleSheets_service_1 = require("../services/googleSheets.service");
const env_1 = require("../config/env");
const staffFinishNotification_1 = require("../utils/staffFinishNotification");
const analiseEmbeds_1 = require("../utils/analiseEmbeds");
function parseEventId(raw) {
    if (!raw)
        return null;
    const t = raw.trim();
    return /^\d+$/.test(t) ? t : null;
}
async function clearMessageComponents(interaction, channelId, messageId) {
    if (!messageId)
        return;
    try {
        const ch = await interaction.client.channels.fetch(channelId);
        if (!ch?.isTextBased() || ch.type === discord_js_1.ChannelType.DM)
            return;
        const msg = await ch.messages.fetch(messageId);
        await msg.edit({ components: [] });
    }
    catch {
        // mensagem apagada ou sem permissão
    }
}
async function disableOriginalButton(interaction, event) {
    await clearMessageComponents(interaction, event.channel_id, event.embed_message_id);
}
async function handleEventoCommand(interaction, ctx) {
    const sub = interaction.options.getSubcommand(true);
    switch (sub) {
        case "iniciar":
            await handleIniciar(interaction, ctx);
            break;
        case "finalizar":
            await handleFinalizar(interaction, ctx);
            break;
        case "analise":
        case "listar":
        case "relatorio":
        case "ranking":
            await handleAnalise(interaction, ctx);
            break;
        case "detalhes":
            await handleDetalhes(interaction, ctx);
            break;
        case "participacao":
            await handleParticipacao(interaction, ctx);
            break;
        case "exportar":
            await handleExportar(interaction, ctx);
            break;
        case "deletar-dados":
            await handleDeletarDados(interaction, ctx);
            break;
        default:
            await interaction.reply({
                embeds: [(0, embedResponse_1.embedResponse)("Comando", "Subcomando desconhecido.", embedResponse_1.EMBED.error)],
                ephemeral: true,
            });
    }
}
async function handleIniciar(interaction, ctx) {
    if (!(await (0, permissions_1.requireStaff)(interaction)))
        return;
    if (!interaction.guild || !interaction.channel?.isTextBased()) {
        await interaction.reply({
            embeds: [
                (0, embedResponse_1.embedResponse)("Canal inválido", "Use este comando em um **canal de texto** do servidor.", embedResponse_1.EMBED.error),
            ],
            ephemeral: true,
        });
        return;
    }
    const nome = interaction.options.getString("nome", true);
    const descricao = interaction.options.getString("descricao");
    const duracao = interaction.options.getInteger("duracao_minutos");
    await interaction.deferReply({ ephemeral: true });
    try {
        const event = await ctx.eventService.createEvent({
            guildId: interaction.guild.id,
            name: nome,
            description: descricao,
            organizerId: interaction.user.id,
            channelId: interaction.channel.id,
            plannedDurationMinutes: duracao,
        });
        const embed = (0, embeds_1.buildEventAnnouncementEmbed)(event, `<@${interaction.user.id}>`);
        const row = (0, embeds_1.buildParticipateRow)(event.id);
        const publicMsg = await interaction.channel.send({
            embeds: [embed],
            components: [row],
        });
        await ctx.eventService.setEmbedMessage(event.id, publicMsg.id);
        await interaction.editReply({
            embeds: [
                (0, embedResponse_1.embedResponse)("Evento iniciado", `**${event.name}**\nID: \`${event.id}\`\nA data/hora de início foi registada no **nome** do evento (lista, export e anúncio).`, embedResponse_1.EMBED.ok),
            ],
        });
        await ctx.logger.log({
            guildId: interaction.guild.id,
            actorId: interaction.user.id,
            action: "EVENT_START",
            targetType: "event",
            targetId: event.id,
            payload: { name: event.name, channelId: interaction.channel.id },
        });
    }
    catch (e) {
        const msg = e instanceof Error ? e.message : "Erro ao criar evento.";
        await interaction.editReply({
            embeds: [(0, embedResponse_1.embedResponse)("Erro", msg, embedResponse_1.EMBED.error)],
        });
    }
}
async function handleFinalizar(interaction, ctx) {
    if (!(await (0, permissions_1.requireStaff)(interaction)))
        return;
    if (!interaction.guild || !interaction.channel?.isTextBased()) {
        await interaction.reply({
            embeds: [
                (0, embedResponse_1.embedResponse)("Canal inválido", "Use em um **canal de texto** do servidor.", embedResponse_1.EMBED.error),
            ],
            ephemeral: true,
        });
        return;
    }
    await interaction.deferReply({ ephemeral: false });
    const rawId = interaction.options.getString("evento_id");
    let eventId = parseEventId(rawId);
    if (!eventId) {
        const active = await ctx.eventService.getActiveEventForChannel(interaction.channel.id);
        if (!active) {
            await interaction.editReply({
                embeds: [
                    (0, embedResponse_1.embedResponse)("Nenhum evento ativo", "Não há evento ativo neste canal. Informe **evento_id** ou use o canal onde o evento foi criado.", embedResponse_1.EMBED.warn),
                ],
            });
            return;
        }
        eventId = active.id;
    }
    // Dois "/evento finalizar" ao mesmo tempo marcavam todo mundo duas vezes.
    if (finalizando.has(eventId)) {
        await interaction.editReply({
            embeds: [
                (0, embedResponse_1.embedResponse)("Já em andamento", "Este evento já está sendo finalizado por outra pessoa. Aguarde o resumo.", embedResponse_1.EMBED.warn),
            ],
        });
        return;
    }
    const before = await ctx.eventService.getEvent(interaction.guild.id, eventId);
    if (before && before.status === "active") {
        finalizando.add(eventId);
        setTimeout(() => finalizando.delete(eventId), 5 * 60 * 1000).unref?.();
    }
    if (!before || before.status !== "active") {
        await interaction.editReply({
            embeds: [
                (0, embedResponse_1.embedResponse)("Evento indisponível", "Evento não encontrado ou já finalizado.", embedResponse_1.EMBED.error),
            ],
        });
        return;
    }
    if (before.channel_id !== interaction.channel.id) {
        finalizando.delete(eventId);
        await interaction.editReply({
            embeds: [
                (0, embedResponse_1.embedResponse)("Canal incorreto", "Este evento foi criado noutro canal. Use **/evento finalizar** no canal original do evento para manter o registo de mensagens consistente.", embedResponse_1.EMBED.warn),
            ],
        });
        return;
    }
    const channel = interaction.channel;
    /** Discord processa no máx. ~50 menções diretas por mensagem; margem para o texto. */
    const MENTION_BATCH = 45;
    /** Tempo para quem só mandou mensagem conseguir clicar em Participar antes do encerramento na BD. */
    const GRACE_MS = 20_000;
    try {
        const participants = await ctx.eventService.listParticipants(eventId);
        const buckets = (0, participation_service_1.buildParticipationBuckets)(participants);
        const registeredUserIds = [...buckets.buttonOnly, ...buckets.both].sort((a, b) => a.localeCompare(b));
        const messageOnlyUserIds = [...buckets.messageOnly].sort((a, b) => a.localeCompare(b));
        const closingEmbed = (0, embeds_1.buildEventClosingReminderEmbed)({
            eventName: before.name,
            moderatorMention: `<@${interaction.user.id}>`,
            registeredUserIds,
            messageOnlyUserIds,
        });
        const row = (0, embeds_1.buildParticipateRow)(eventId);
        let lastCallMessage = null;
        if (messageOnlyUserIds.length > 0) {
            for (let i = 0; i < messageOnlyUserIds.length; i += MENTION_BATCH) {
                const batch = messageOnlyUserIds.slice(i, i + MENTION_BATCH);
                const content = batch.map((id) => `<@${id}>`).join(" ");
                if (i === 0) {
                    lastCallMessage = await channel.send({
                        content,
                        embeds: [closingEmbed],
                        components: [row],
                        allowedMentions: { users: batch },
                    });
                }
                else {
                    await channel.send({
                        content,
                        allowedMentions: { users: batch },
                    });
                }
            }
            await (0, promises_1.setTimeout)(GRACE_MS);
        }
        else {
            lastCallMessage = await channel.send({
                embeds: [closingEmbed],
                components: [row],
            });
        }
        const stats = await ctx.eventService.finalizeEvent(eventId, interaction.guild.id);
        const finishedEvent = await ctx.eventService.getEvent(interaction.guild.id, eventId);
        await disableOriginalButton(interaction, before);
        if (lastCallMessage) {
            try {
                await lastCallMessage.edit({ components: [] });
            }
            catch {
                // mensagem apagada ou sem permissão
            }
        }
        const { row: addPointsRow, expiresAtSec } = (0, embeds_1.buildFinishAddPointsRow)(eventId);
        const embeds = (0, embeds_1.buildThankYouEmbeds)(stats, before.name, expiresAtSec);
        const thankYouMsg = await channel.send({
            embeds,
            components: [addPointsRow],
        });
        (0, embeds_1.scheduleClearMessageComponents)(thankYouMsg);
        const graceNote = messageOnlyUserIds.length > 0
            ? ` Foi dada uma janela de **${GRACE_MS / 1000}s** após o aviso para quem só tinha mensagens confirmar pelo botão.`
            : "";
        const sheets = new googleSheets_service_1.GoogleSheetsService();
        let sheetsSynced = false;
        try {
            if (sheets.isEnabled() && interaction.guild) {
                await sheets.appendFinishedEventRow(interaction.guild, before, stats);
                sheetsSynced = true;
            }
        }
        catch (sheetErr) {
            console.error("[evento] Google Sheets:", sheetErr);
        }
        let dmNote = "";
        if (finishedEvent) {
            const dmSent = await (0, staffFinishNotification_1.sendStaffFinishDm)(interaction.user, interaction.guild, finishedEvent, stats, env_1.env.googleSheetsReportUrl, sheetsSynced);
            dmNote = dmSent
                ? "\n📬 Os dados do relatório foram enviados na sua **DM**."
                : "\n⚠️ Não foi possível enviar DM (verifique se suas mensagens diretas estão abertas).";
        }
        await interaction.editReply({
            embeds: [
                (0, embedResponse_1.embedResponse)("Evento finalizado", `**${before.name}** foi finalizado.${graceNote} O resumo foi enviado no canal.${dmNote}`, embedResponse_1.EMBED.ok),
            ],
        });
        try {
            await ctx.logger.log({
                guildId: interaction.guild.id,
                actorId: interaction.user.id,
                action: "EVENT_END",
                targetType: "event",
                targetId: eventId,
                payload: {
                    uniqueParticipants: stats.snapshot.unique_participants,
                    totalMessages: stats.snapshot.total_messages,
                },
            });
        }
        catch (logErr) {
            console.error("[evento] log administrativo:", logErr);
        }
        try {
            const participantIds = new Set();
            for (const u of stats.buckets.buttonOnly)
                participantIds.add(u);
            for (const u of stats.buckets.messageOnly)
                participantIds.add(u);
            for (const u of stats.buckets.both)
                participantIds.add(u);
            (0, rewards_1.rewardEventParticipants)([...participantIds], eventId);
        }
        catch (pointsErr) {
            console.error("[evento] pontos de participação:", pointsErr);
        }
    }
    catch (e) {
        const msg = e instanceof Error ? e.message : "Erro ao finalizar.";
        await interaction.editReply({
            embeds: [(0, embedResponse_1.embedResponse)("Erro", msg, embedResponse_1.EMBED.error)],
        });
    }
}
async function handleAnalise(interaction, ctx) {
    await interaction.deferReply({ ephemeral: true });
    if (!(await (0, permissions_1.requireStaff)(interaction)))
        return;
    if (!interaction.guild) {
        await (0, permissions_1.replyEphemeralCommand)(interaction, "Servidor necessário", "Use este comando em um **servidor**.", embedResponse_1.EMBED.error);
        return;
    }
    const { year: cy } = (0, analiseEmbeds_1.saoPauloNowParts)();
    const mesOpt = interaction.options.getInteger("mes");
    const ano = interaction.options.getInteger("ano") ?? cy;
    /** Sem `mes` → ano inteiro (0). Com `mes` → só aquele mês. */
    const mes = mesOpt ?? 0;
    const events = await ctx.eventService.listEventsForPeriod(interaction.guild.id, ano, mes);
    const report = await ctx.reportService.getPeriodReport(interaction.guild.id, ano, mes);
    const payload = (0, analiseEmbeds_1.buildAnaliseListPayload)({
        year: ano,
        month: mes,
        page: 0,
        events,
        aggregate: report.aggregate,
    });
    await interaction.editReply(payload);
}
async function handleDetalhes(interaction, ctx) {
    await interaction.deferReply({ ephemeral: true });
    if (!(await (0, permissions_1.requireStaff)(interaction)))
        return;
    if (!interaction.guild) {
        await (0, permissions_1.replyEphemeralCommand)(interaction, "Servidor necessário", "Use este comando em um **servidor**.", embedResponse_1.EMBED.error);
        return;
    }
    const eventId = parseEventId(interaction.options.getString("evento_id", true));
    if (!eventId) {
        await (0, permissions_1.replyEphemeralCommand)(interaction, "ID inválido", "Informe um ID numérico de evento.", embedResponse_1.EMBED.error);
        return;
    }
    const ev = await ctx.eventService.getEvent(interaction.guild.id, eventId);
    if (!ev) {
        await interaction.editReply({
            embeds: [(0, embedResponse_1.embedResponse)("Não encontrado", "Evento não encontrado.", embedResponse_1.EMBED.error)],
        });
        return;
    }
    const participants = await ctx.eventService.listParticipants(eventId);
    const snapshot = await ctx.eventService.getSnapshot(eventId);
    const embed = new discord_js_1.EmbedBuilder()
        .setTitle(ev.name)
        .setDescription(ev.description ?? "_Sem descrição_")
        .addFields({ name: "ID", value: `\`${ev.id}\``, inline: true }, { name: "Status", value: ev.status, inline: true }, { name: "Canal", value: `<#${ev.channel_id}>`, inline: true }, {
        name: "Início",
        value: `<t:${Math.floor(ev.started_at.getTime() / 1000)}:F>`,
        inline: false,
    })
        .setColor(0x5865f2);
    if (ev.ended_at) {
        embed.addFields({
            name: "Fim",
            value: `<t:${Math.floor(ev.ended_at.getTime() / 1000)}:F>`,
            inline: false,
        });
    }
    if (snapshot) {
        embed.addFields({
            name: "Snapshot (finalização)",
            value: [
                `Participantes únicos: ${snapshot.unique_participants}`,
                `Total msgs: ${snapshot.total_messages}`,
                `Só botão: ${snapshot.count_button_only} | Só msg: ${snapshot.count_message_only} | Ambos: ${snapshot.count_both}`,
            ].join("\n"),
            inline: false,
        });
    }
    const buckets = (0, participation_service_1.buildParticipationBuckets)(participants);
    const partsEmbed = new discord_js_1.EmbedBuilder()
        .setTitle("Participantes (estatísticas)")
        .setColor(0x2f3136)
        .addFields({
        name: `Apenas botão (${buckets.buttonOnly.length})`,
        value: (0, text_1.formatUserList)(buckets.buttonOnly, 20),
        inline: false,
    }, {
        name: `Apenas mensagens (${buckets.messageOnly.length})`,
        value: (0, text_1.formatUserList)(buckets.messageOnly, 20),
        inline: false,
    }, {
        name: `Botão e mensagens (${buckets.both.length})`,
        value: (0, text_1.formatUserList)(buckets.both, 20),
        inline: false,
    })
        .setFooter({
        text: "Use os botões abaixo para ver todos os <@ID> ou adicionar pontos aos participantes.",
    });
    await interaction.editReply({
        embeds: [embed, partsEmbed],
        components: [(0, embeds_1.buildViewParticipantsRow)(eventId)],
    });
}
async function handleParticipacao(interaction, ctx) {
    if (!interaction.guild) {
        await interaction.reply({
            embeds: [
                (0, embedResponse_1.embedResponse)("Servidor necessário", "Use este comando em um **servidor**.", embedResponse_1.EMBED.error),
            ],
            ephemeral: true,
        });
        return;
    }
    const target = interaction.options.getUser("membro") ?? interaction.user;
    await interaction.deferReply({ ephemeral: true });
    const { ended, active } = await ctx.eventService.getParticipationCountsForMember(interaction.guild.id, target.id);
    const self = target.id === interaction.user.id;
    const embed = new discord_js_1.EmbedBuilder()
        .setTitle("Participação em eventos")
        .setColor(embedResponse_1.EMBED.brand)
        .setThumbnail(target.displayAvatarURL({ size: 128 }))
        .setDescription(self
        ? "Histórico no **servidor atual** (registro por botão e/ou mensagens durante o evento)."
        : `Estatísticas de ${target} neste servidor.`)
        .addFields({
        name: "Eventos finalizados",
        value: self
            ? `Você participou de **${ended}** evento(s) já finalizado(s).`
            : `${target} participou de **${ended}** evento(s) já finalizado(s).`,
        inline: false,
    }, {
        name: "Eventos ativos agora",
        value: self
            ? `Você está registrado(a) em **${active}** evento(s) ativo(s) neste momento.`
            : `${target} está registrado(a) em **${active}** evento(s) ativo(s) neste momento.`,
        inline: false,
    });
    await interaction.editReply({ embeds: [embed] });
}
async function handleExportar(interaction, ctx) {
    await interaction.deferReply({ ephemeral: true });
    if (!(await (0, permissions_1.requireAdmin)(interaction)))
        return;
    if (!interaction.guild) {
        await (0, permissions_1.replyEphemeralCommand)(interaction, "Servidor necessário", "Use este comando em um **servidor**.", embedResponse_1.EMBED.error);
        return;
    }
    const { year: cy, month: cm } = (0, analiseEmbeds_1.saoPauloNowParts)();
    const mes = interaction.options.getInteger("mes") ?? cm;
    const ano = interaction.options.getInteger("ano") ?? cy;
    const formato = interaction.options.getString("formato", true);
    const payload = await ctx.exportService.buildMonthExport(interaction.guild.id, ano, mes);
    const buf = formato === "json"
        ? Buffer.from(JSON.stringify(payload, null, 2), "utf8")
        : Buffer.from(ctx.exportService.toCsv(payload), "utf8");
    const ext = formato === "json" ? "json" : "csv";
    const att = new discord_js_1.AttachmentBuilder(buf, {
        name: `eventos-${interaction.guild.id}-${ano}-${mes}.${ext}`,
    });
    await interaction.editReply({
        embeds: [
            (0, embedResponse_1.embedResponse)("Exportação pronta", `Formato **${ext.toUpperCase()}** · ${payload.events.length} evento(s) no período.`, embedResponse_1.EMBED.ok),
        ],
        files: [att],
    });
    await ctx.logger.log({
        guildId: interaction.guild.id,
        actorId: interaction.user.id,
        action: "DATA_EXPORT",
        payload: { formato, mes, ano, eventCount: payload.events.length },
    });
}
async function handleDeletarDados(interaction, _ctx) {
    if (!(await (0, permissions_1.requireAdmin)(interaction)))
        return;
    if (!interaction.guild) {
        await (0, permissions_1.replyEphemeralCommand)(interaction, "Servidor necessário", "Use este comando em um **servidor**.", embedResponse_1.EMBED.error);
        return;
    }
    await interaction.reply({
        embeds: [(0, purgeDataButtonHandler_1.buildPurgeConfirmationEmbed)()],
        components: [(0, purgeDataButtonHandler_1.buildPurgeConfirmationRow)()],
        ephemeral: true,
    });
}
