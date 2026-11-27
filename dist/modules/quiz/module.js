"use strict";
const database_1 = require("../../db/database");
const logger_1 = require("../../utils/logger");
Object.defineProperty(exports, "__esModule", { value: true });
exports.quizModule = void 0;
const discord_js_1 = require("discord.js");
const config_1 = require("../../config");
const rewards_1 = require("../points/rewards");
const client_log_1 = require("../points/client-log");
const store_1 = require("./store");
const activeQuizzes = new Map();
/**
 * Distribuições de pontos pendentes ficam no banco: reiniciar o bot depois do quiz
 * não faz a staff perder o botão "Distribuir pontos".
 */
const pendingQuizRewards = {
    db() {
        return (0, database_1.getDb)();
    },
    get(token) {
        const row = this.db().prepare('SELECT data FROM quiz_pending_rewards WHERE token = ?').get(token);
        if (!row)
            return undefined;
        try {
            return JSON.parse(row.data);
        }
        catch {
            return undefined;
        }
    },
    set(token, value) {
        this.db().prepare('INSERT OR REPLACE INTO quiz_pending_rewards (token, data) VALUES (?, ?)').run(token, JSON.stringify(value));
    },
    delete(token) {
        this.db().prepare('DELETE FROM quiz_pending_rewards WHERE token = ?').run(token);
    },
    /** Retira o pendente de forma atômica: só um admin consegue distribuir. */
    claim(token) {
        return this.db().prepare('DELETE FROM quiz_pending_rewards WHERE token = ?').run(token).changes === 1;
    },
};
function newRewardToken() {
    return Math.random().toString(36).slice(2, 10);
}
function isQuizAdmin(member) {
    if (!member)
        return false;
    return (member.permissions.has(discord_js_1.PermissionFlagsBits.Administrator) ||
        member.permissions.has(discord_js_1.PermissionFlagsBits.ManageGuild));
}
function buildQuizScores(active, quiz) {
    const scores = new Map();
    active.answers.forEach((ans, key) => {
        const [userId] = key.split('_');
        const q = quiz.perguntas[ans.questionIndex];
        if (q && ans.answerIndex === q.corretaIndex) {
            const pts = q.pontos ?? quiz.pontosPadrao ?? 1;
            scores.set(userId, (scores.get(userId) ?? 0) + pts);
        }
    });
    return scores;
}
function buildRankingEmbed(quiz, ranking, extraFields) {
    const embed = new discord_js_1.EmbedBuilder()
        .setTitle('🏆 Ranking Final')
        .setDescription(`Quiz: **${quiz.titulo}**`)
        .setColor(0xffd700);
    if (ranking.length === 0) {
        embed.addFields({ name: 'Resultado', value: 'Nenhuma resposta correta.' });
    }
    else {
        embed.addFields({
            name: 'Top 10',
            value: ranking
                .map(([uid, pts], i) => {
                const medal = i < 3 ? ['🥇', '🥈', '🥉'][i] : `${i + 1}.`;
                return `${medal} <@${uid}> — **${pts}** acerto(s)`;
            })
                .join('\n'),
        });
    }
    for (const field of extraFields ?? []) {
        embed.addFields(field);
    }
    return embed;
}
function rewardSummaryField(rewards) {
    const lines = [];
    if (rewards.top3.length > 0) {
        lines.push(`🥇🥈🥉 Top 3: **+${rewards.top3Points}** pts (${rewards.top3.length})`);
    }
    if (rewards.others.length > 0) {
        lines.push(`👥 Demais: **+${rewards.othersPoints}** pts (${rewards.others.length})`);
    }
    return {
        name: '💰 Recompensas creditadas',
        value: lines.length ? lines.join('\n') : '_Nenhum ponto creditado._',
    };
}
function formatAlternativas(alternativas) {
    return alternativas
        .slice(0, 6)
        .map((text, idx) => {
        const letter = String.fromCharCode(65 + idx);
        const clean = text.replace(/^[A-Fa-f]\)\s*/, '').trim();
        return `**${letter})** ${clean}`;
    })
        .join('\n');
}
function estimateQuizDurationSeconds(quiz) {
    return quiz.perguntas.reduce((sum, q) => sum + (q.tempo ?? quiz.tempoPadrao ?? 20), 0);
}
function formatDurationPt(totalSeconds) {
    if (totalSeconds < 60)
        return `~${totalSeconds} segundos`;
    const mins = Math.ceil(totalSeconds / 60);
    return mins === 1 ? '~1 minuto' : `~${mins} minutos`;
}
function buildQuizStartAnnouncementEmbed(quiz, starter, channelId) {
    const totalQuestions = quiz.perguntas.length;
    const estimatedSec = estimateQuizDurationSeconds(quiz);
    const pontosPadrao = quiz.pontosPadrao ?? 1;
    const tempoPadrao = quiz.tempoPadrao ?? 20;
    const tempos = quiz.perguntas.map((q) => q.tempo ?? tempoPadrao);
    const tempoMin = Math.min(...tempos);
    const tempoMax = Math.max(...tempos);
    const tempoLabel = tempoMin === tempoMax
        ? `${tempoMin}s por pergunta`
        : `${tempoMin}s–${tempoMax}s por pergunta`;
    let description = [
        `O quiz **${quiz.titulo}** está começando neste canal.`,
        '',
        '> Responda clicando nos botões **A, B, C…** em cada pergunta.',
        '> A **primeira pergunta** será enviada em **5 segundos**.',
    ].join('\n');
    if (quiz.descricao?.trim()) {
        description = `**Sobre o quiz**\n${quiz.descricao.trim()}\n\n${description}`;
    }
    return new discord_js_1.EmbedBuilder()
        .setTitle('🎮 Quiz iniciado!')
        .setDescription(description)
        .addFields({ name: '👤 Iniciado por', value: `<@${starter.id}> (${starter.username})`, inline: true }, { name: '📝 Perguntas', value: String(totalQuestions), inline: true }, { name: '⏱️ Duração estimada', value: formatDurationPt(estimatedSec), inline: true }, { name: '⏳ Tempo por pergunta', value: tempoLabel, inline: true }, { name: '🎯 Pontuação', value: `**${pontosPadrao}** pt(s) por acerto (padrão)`, inline: true }, { name: '📍 Canal', value: `<#${channelId}>`, inline: true })
        .setColor(0x5865f2)
        .setFooter({ text: `Quiz · ID ${quiz.id}` })
        .setTimestamp();
}
function buildQuestionEmbed(quiz, q, qIndex, tempo, startedAtMs) {
    const endsAt = Math.floor((startedAtMs + tempo * 1000) / 1000);
    const hasNext = qIndex + 1 < quiz.perguntas.length;
    const nextStartsAt = endsAt;
    let tempoField = `**Termina:** <t:${endsAt}:R>\n` +
        `**Tempo:** ${tempo}s`;
    if (hasNext) {
        tempoField += `\n**Próxima pergunta em:** <t:${nextStartsAt}:R>`;
    }
    return new discord_js_1.EmbedBuilder()
        .setTitle(`📝 Pergunta ${qIndex + 1}/${quiz.perguntas.length}`)
        .setDescription(String(q.enunciado ?? '').slice(0, 4000) || '_Sem enunciado_')
        .addFields({ name: '📌 Alternativas', value: (formatAlternativas(q.alternativas) || '_Sem alternativas_').slice(0, 1024) }, { name: '⏱️ Tempo', value: tempoField })
        .setColor(0x5865f2);
}
function buildAnswerRows(quizId, qIndex, alternativas) {
    const rows = [];
    let row = new discord_js_1.ActionRowBuilder();
    alternativas.slice(0, 6).forEach((_, idx) => {
        if (row.components.length >= 5) {
            rows.push(row);
            row = new discord_js_1.ActionRowBuilder();
        }
        row.addComponents(new discord_js_1.ButtonBuilder()
            .setCustomId(`quiz_answer_${quizId}_${qIndex}_${idx}`)
            .setLabel(String.fromCharCode(65 + idx))
            .setStyle(discord_js_1.ButtonStyle.Primary));
    });
    if (row.components.length)
        rows.push(row);
    return rows;
}
function updateQuizStatus(quiz, q, qIndex, active, tempo) {
    const startedAt = active.questionStartTime;
    const endsAt = startedAt + tempo * 1000;
    const hasNext = qIndex + 1 < quiz.perguntas.length;
    const nextQ = hasNext ? quiz.perguntas[qIndex + 1] : undefined;
    store_1.quizStore.setStatus({
        quizId: quiz.id,
        quizTitle: quiz.titulo,
        channelId: active.channelId,
        currentQuestionIndex: qIndex,
        totalQuestions: quiz.perguntas.length,
        participantes: active.participants.size,
        startTime: startedAt,
        progresso: (qIndex + 1) / quiz.perguntas.length,
        currentQuestion: {
            numero: qIndex + 1,
            total: quiz.perguntas.length,
            enunciado: q.enunciado,
            tempoRestante: tempo,
            tempoTotal: tempo,
            startsAt: startedAt,
            endsAt,
        },
        nextQuestion: nextQ
            ? {
                numero: qIndex + 2,
                enunciado: nextQ.enunciado,
                prevista: tempo,
                startsAt: endsAt,
            }
            : undefined,
    });
}
async function disableQuestionMessage(channel, messageId) {
    if (!messageId)
        return;
    try {
        const msg = await channel.messages.fetch(messageId);
        await msg.edit({ components: [] });
    }
    catch {
        /* mensagem apagada ou sem permissão */
    }
}
async function stopActiveQuiz(channel) {
    const active = activeQuizzes.get(channel.id);
    if (!active)
        return false;
    if (active.nextTimeout) {
        clearTimeout(active.nextTimeout);
        active.nextTimeout = undefined;
    }
    await disableQuestionMessage(channel, active.messageId);
    activeQuizzes.delete(channel.id);
    store_1.quizStore.setStatus(null);
    return true;
}
async function sendQuestion(channel, quiz, qIndex, active) {
    if (!activeQuizzes.has(channel.id) || activeQuizzes.get(channel.id) !== active)
        return;
    const q = quiz.perguntas[qIndex];
    if (!q)
        return;
    // Fecha a pergunta anterior já (cliques atrasados não contam) e só depois edita a mensagem.
    active.currentQuestionIndex = -1;
    await disableQuestionMessage(channel, active.messageId);
    if (activeQuizzes.get(channel.id) !== active)
        return; // /quiz stop chegou enquanto esperávamos
    const tempo = q.tempo ?? quiz.tempoPadrao ?? 20;
    const startedAt = Date.now();
    const embed = buildQuestionEmbed(quiz, q, qIndex, tempo, startedAt);
    const msg = await channel.send({
        embeds: [embed],
        components: buildAnswerRows(quiz.id, qIndex, q.alternativas),
    });
    if (activeQuizzes.get(channel.id) !== active) {
        await disableQuestionMessage(channel, msg.id);
        return;
    }
    active.messageId = msg.id;
    active.currentQuestionIndex = qIndex;
    active.questionStartTime = startedAt;
    active.deadline = startedAt + tempo * 1000;
    updateQuizStatus(quiz, q, qIndex, active, tempo);
    if (active.nextTimeout)
        clearTimeout(active.nextTimeout);
    active.nextTimeout = setTimeout(() => {
        void (async () => {
            if (!activeQuizzes.has(channel.id) || activeQuizzes.get(channel.id) !== active)
                return;
            try {
                if (qIndex + 1 < quiz.perguntas.length) {
                    await sendQuestion(channel, quiz, qIndex + 1, active);
                }
                else {
                    await finishQuiz(channel, quiz, active);
                    encerrarQuiz(channel.id, active);
                }
            }
            catch (error) {
                // Sem isto o quiz ficava "ativo" para sempre e o canal travava.
                logger_1.log.error(`[quiz] Erro no quiz ${quiz.id} (pergunta ${qIndex + 2}):`, error);
                encerrarQuiz(channel.id, active);
                await channel.send({ content: '⚠️ O quiz foi interrompido por um erro. A staff pode iniciar de novo com `/quiz start`.' }).catch(() => null);
            }
        })();
    }, tempo * 1000);
}
function encerrarQuiz(channelId, active) {
    if (active.nextTimeout)
        clearTimeout(active.nextTimeout);
    if (activeQuizzes.get(channelId) === active) {
        activeQuizzes.delete(channelId);
        store_1.quizStore.setStatus(null);
    }
}
async function finishQuiz(channel, quiz, active) {
    if (active.nextTimeout) {
        clearTimeout(active.nextTimeout);
        active.nextTimeout = undefined;
    }
    await disableQuestionMessage(channel, active.messageId);
    const scores = buildQuizScores(active, quiz);
    const ranking = [...scores.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
    const embed = buildRankingEmbed(quiz, ranking);
    const canReward = config_1.env.pointsEnabled && (active.participants.size > 0 || scores.size > 0);
    const components = [];
    let token = null;
    if (canReward) {
        token = newRewardToken();
        pendingQuizRewards.set(token, {
            quizId: quiz.id,
            quizTitle: quiz.titulo,
            channelId: channel.id,
            scores: [...scores.entries()],
            participants: [...active.participants],
            rewarded: false,
            createdAt: Date.now(),
        });
        components.push(new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.ButtonBuilder()
            .setCustomId(`quiz_reward:${token}`)
            .setLabel('Distribuir pontos')
            .setStyle(discord_js_1.ButtonStyle.Success)
            .setEmoji('💰')));
        embed.setFooter({ text: 'Admin: clique em Distribuir pontos para creditar o saldo.' });
    }
    await channel.send({
        embeds: [embed],
        components,
    });
}
async function handleQuizStart(interaction) {
    const quizId = interaction.options.getString('quiz_id', true);
    const channel = interaction.options.getChannel('canal') ?? interaction.channel;
    if (!channel || !('send' in channel) || typeof channel.send !== 'function') {
        await interaction.reply({ content: '❌ Canal inválido.', flags: discord_js_1.MessageFlags.Ephemeral });
        return;
    }
    if (activeQuizzes.has(channel.id)) {
        await interaction.reply({ content: '❌ Quiz já ativo. Use `/quiz stop`.', flags: discord_js_1.MessageFlags.Ephemeral });
        return;
    }
    const quiz = store_1.quizStore.getQuiz(quizId);
    if (!quiz?.perguntas.length) {
        await interaction.reply({ content: '❌ Quiz não encontrado ou vazio.', flags: discord_js_1.MessageFlags.Ephemeral });
        return;
    }
    const active = {
        quizId: quiz.id,
        channelId: channel.id,
        currentQuestionIndex: 0,
        questionStartTime: Date.now(),
        participants: new Set(),
        answeredQuestions: new Map(),
        answers: new Map(),
    };
    activeQuizzes.set(channel.id, active);
    store_1.quizStore.setStatus({
        quizId: quiz.id,
        quizTitle: quiz.titulo,
        channelId: channel.id,
        currentQuestionIndex: 0,
        totalQuestions: quiz.perguntas.length,
        participantes: 0,
        startTime: Date.now(),
        progresso: 0,
    });
    await interaction.reply({ content: `✅ Quiz **${quiz.titulo}** iniciado!`, flags: discord_js_1.MessageFlags.Ephemeral });
    try {
        await channel.send({
            embeds: [buildQuizStartAnnouncementEmbed(quiz, interaction.user, channel.id)],
        });
        await new Promise((resolve) => setTimeout(resolve, 5000));
        if (!activeQuizzes.has(channel.id) || activeQuizzes.get(channel.id) !== active)
            return;
        await sendQuestion(channel, quiz, 0, active);
    }
    catch (error) {
        // Ex.: o bot não pode escrever no canal escolhido. Libera o canal para tentar de novo.
        logger_1.log.error(`[quiz] Não consegui iniciar o quiz ${quiz.id}:`, error);
        encerrarQuiz(channel.id, active);
        await interaction.followUp({ content: '❌ Não consegui enviar o quiz nesse canal. Confira se tenho permissão de enviar mensagens lá.', flags: discord_js_1.MessageFlags.Ephemeral }).catch(() => null);
    }
}
const quizCommand = {
    data: new discord_js_1.SlashCommandBuilder()
        .setName('quiz')
        .setDescription('Quizzes interativos da comunidade (staff)')
        .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.ManageGuild)
        .addSubcommand((s) => s
        .setName('start')
        .setDescription('Inicia um quiz')
        .addStringOption((o) => o.setName('quiz_id').setDescription('ID do quiz').setRequired(true).setAutocomplete(true))
        .addChannelOption((o) => o.setName('canal').setDescription('Canal (opcional)')))
        .addSubcommand((s) => s.setName('stop').setDescription('Para o quiz do canal'))
        .addSubcommand((s) => s.setName('list').setDescription('Lista quizzes')),
    execute: async (interaction) => {
        const sub = interaction.options.getSubcommand();
        // Iniciar/parar/listar quiz é tarefa da staff (a lista mostra os IDs dos quizzes).
        if (!isQuizAdmin(interaction.member)) {
            await interaction.reply({ content: '❌ Apenas a staff pode gerenciar quizzes.', flags: discord_js_1.MessageFlags.Ephemeral });
            return;
        }
        if (sub === 'start')
            return handleQuizStart(interaction);
        if (sub === 'list') {
            const list = store_1.quizStore.getQuizzes();
            const embed = new discord_js_1.EmbedBuilder()
                .setTitle('📚 Quizzes')
                .setDescription(list.length
                ? list.map((q) => `**${q.titulo}** — \`${q.id}\` (${q.perguntas.length} perguntas)`).join('\n')
                : 'Nenhum quiz cadastrado.')
                .setColor(0x5865f2);
            await interaction.reply({ embeds: [embed], flags: discord_js_1.MessageFlags.Ephemeral });
            return;
        }
        if (sub === 'stop') {
            const ch = interaction.channel;
            if (!ch?.isTextBased()) {
                await interaction.reply({ content: '❌ Canal inválido.', flags: discord_js_1.MessageFlags.Ephemeral });
                return;
            }
            const stopped = await stopActiveQuiz(ch);
            await interaction.reply({
                content: stopped ? '✅ Quiz parado.' : '❌ Nenhum quiz ativo neste canal.',
                flags: discord_js_1.MessageFlags.Ephemeral,
            });
        }
    },
};
async function handleQuizAutocomplete(interaction) {
    if (interaction.commandName !== 'quiz')
        return false;
    if (interaction.options.getSubcommand() !== 'start')
        return false;
    const focused = interaction.options.getFocused(true);
    if (focused.name !== 'quiz_id')
        return false;
    const q = focused.value.toLowerCase();
    const filtered = store_1.quizStore
        .getQuizzes()
        .filter((x) => x.id.toLowerCase().includes(q) || x.titulo.toLowerCase().includes(q))
        .slice(0, 25);
    await interaction.respond(filtered.map((x) => ({ name: `${x.titulo} (${x.id})`, value: x.id })));
    return true;
}
async function handleQuizButton(interaction) {
    if (interaction.customId.startsWith('quiz_reward:')) {
        return handleQuizRewardButton(interaction);
    }
    const m = interaction.customId.match(/^quiz_answer_(.+)_(\d+)_(\d+)$/);
    if (!m)
        return false;
    const channel = interaction.channel;
    if (!channel)
        return false;
    const active = activeQuizzes.get(channel.id);
    if (!active || active.quizId !== m[1]) {
        await interaction.reply({ content: '❌ Quiz inativo.', flags: discord_js_1.MessageFlags.Ephemeral });
        return true;
    }
    const qIndex = parseInt(m[2], 10);
    const ansIndex = parseInt(m[3], 10);
    const quiz = store_1.quizStore.getQuiz(active.quizId);
    if (!quiz)
        return true;
    const question = quiz.perguntas[qIndex];
    if (!question || qIndex !== active.currentQuestionIndex || (active.deadline && Date.now() > active.deadline)) {
        await interaction.reply({ content: '❌ Pergunta expirada.', flags: discord_js_1.MessageFlags.Ephemeral });
        return true;
    }
    const userId = interaction.user.id;
    const answered = active.answeredQuestions.get(userId) ?? new Set();
    if (answered.has(qIndex)) {
        await interaction.reply({ content: '❌ Já respondeu.', flags: discord_js_1.MessageFlags.Ephemeral });
        return true;
    }
    answered.add(qIndex);
    active.answeredQuestions.set(userId, answered);
    active.participants.add(userId);
    active.answers.set(`${userId}_${qIndex}`, { questionIndex: qIndex, answerIndex: ansIndex });
    const ok = ansIndex === question.corretaIndex;
    await interaction.reply({
        content: ok ? '✅ Correto!' : '❌ Incorreto.',
        flags: discord_js_1.MessageFlags.Ephemeral,
    });
    return true;
}
async function handleQuizRewardButton(interaction) {
    const token = interaction.customId.slice('quiz_reward:'.length);
    const pending = pendingQuizRewards.get(token);
    if (!pending || pending.rewarded) {
        await interaction.reply({ content: '❌ Esta distribuição já foi feita ou expirou.', flags: discord_js_1.MessageFlags.Ephemeral });
        return true;
    }
    if (Date.now() - pending.createdAt > 24 * 60 * 60 * 1000) {
        pendingQuizRewards.delete(token);
        await interaction.reply({ content: '❌ Esta distribuição expirou.', flags: discord_js_1.MessageFlags.Ephemeral });
        return true;
    }
    if (!isQuizAdmin(interaction.member)) {
        await interaction.reply({
            content: '❌ Apenas administradores podem distribuir pontos.',
            flags: discord_js_1.MessageFlags.Ephemeral,
        });
        return true;
    }
    const modal = new discord_js_1.ModalBuilder()
        .setCustomId(`quiz_reward_modal:${token}`)
        .setTitle('Distribuir pontos do quiz');
    modal.addComponents(new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.TextInputBuilder()
        .setCustomId('pontos_top3')
        .setLabel('Pontos para o top 3')
        .setStyle(discord_js_1.TextInputStyle.Short)
        .setPlaceholder('Ex.: 250')
        .setRequired(true)
        .setMaxLength(6)), new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.TextInputBuilder()
        .setCustomId('pontos_demais')
        .setLabel('Pontos para os demais participantes')
        .setStyle(discord_js_1.TextInputStyle.Short)
        .setPlaceholder('Ex.: 100')
        .setRequired(true)
        .setMaxLength(6)));
    await interaction.showModal(modal);
    return true;
}
function parsePointsInput(raw) {
    const n = Number.parseInt(raw.trim(), 10);
    if (!Number.isFinite(n) || n < 0)
        return null;
    if (n > 1_000_000)
        return null;
    return n;
}
async function handleQuizRewardModal(interaction) {
    const token = interaction.customId.slice('quiz_reward_modal:'.length);
    const pending = pendingQuizRewards.get(token);
    if (!pending || pending.rewarded) {
        await interaction.reply({ content: '❌ Esta distribuição já foi feita ou expirou.', flags: discord_js_1.MessageFlags.Ephemeral });
        return true;
    }
    if (!isQuizAdmin(interaction.member)) {
        await interaction.reply({
            content: '❌ Apenas administradores podem distribuir pontos.',
            flags: discord_js_1.MessageFlags.Ephemeral,
        });
        return true;
    }
    const top3Points = parsePointsInput(interaction.fields.getTextInputValue('pontos_top3'));
    const othersPoints = parsePointsInput(interaction.fields.getTextInputValue('pontos_demais'));
    if (top3Points == null || othersPoints == null) {
        await interaction.reply({
            content: '❌ Informe valores válidos (números inteiros ≥ 0).',
            flags: discord_js_1.MessageFlags.Ephemeral,
        });
        return true;
    }
    // Retira o pendente antes de qualquer await: dois admins ao mesmo tempo não pagam duas vezes.
    if (!pendingQuizRewards.claim(token)) {
        await interaction.reply({ content: '❌ Esta distribuição já foi feita por outra pessoa.', flags: discord_js_1.MessageFlags.Ephemeral });
        return true;
    }
    pending.rewarded = true;
    await interaction.deferReply({ flags: discord_js_1.MessageFlags.Ephemeral });
    const scores = new Map(pending.scores);
    const participants = new Set(pending.participants);
    const rewards = (0, rewards_1.rewardQuizFinish)({
        quizId: pending.quizId,
        quizTitle: pending.quizTitle,
        scores,
        participants,
        top3Points,
        othersPoints,
    });
    pending.rewarded = true;
    pendingQuizRewards.delete(token);
    const quiz = store_1.quizStore.getQuiz(pending.quizId);
    const ranking = [...scores.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
    const embed = buildRankingEmbed(quiz ?? { id: pending.quizId, titulo: pending.quizTitle, perguntas: [] }, ranking, [rewardSummaryField(rewards)]);
    embed.setFooter({ text: `Pontos distribuídos por ${interaction.user.tag}` });
    try {
        if (interaction.message?.editable) {
            await interaction.message.edit({ embeds: [embed], components: [] });
        }
    }
    catch {
        /* mensagem apagada */
    }
    await (0, client_log_1.postCoLog)(interaction.client, 'Quiz finalizado', `${(0, rewards_1.formatQuizFinishRewardLog)(pending.quizTitle, pending.quizId, rewards)}\n\n_Por <@${interaction.user.id}>_`, interaction.guild ? `#${interaction.guild.name}` : undefined);
    await interaction.editReply({
        content: `✅ Pontos creditados — top 3: **+${top3Points}**, demais: **+${othersPoints}**. Log enviado.`,
    });
    return true;
}
exports.quizModule = {
    id: 'quiz',
    label: 'Quiz',
    commands: [quizCommand],
    handleInteraction: async (interaction) => {
        if (interaction.isAutocomplete())
            return handleQuizAutocomplete(interaction);
        if (interaction.isButton())
            return handleQuizButton(interaction);
        if (interaction.isModalSubmit() && interaction.customId.startsWith('quiz_reward_modal:')) {
            return handleQuizRewardModal(interaction);
        }
        return false;
    },
};
