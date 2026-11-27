"use strict";
const { AttachmentBuilder, ChannelType, EmbedBuilder, MessageFlags, PermissionFlagsBits, SlashCommandBuilder, } = require("discord.js");
const { buildErrorEmbed, buildSuccessEmbed } = require("../../embeds/builders");
const { formatDiscordTimestampFull } = require("../../utils/helpers");
const { isSiteAdmin } = require("../../utils/discord-admin");
const { log } = require("../../utils/logger");
const store = require("./store");
const ui = require("./ui");
const service = require("./service");
const PRIORITY_CHOICES = [
    { name: '🟢 Baixa', value: 'baixa' },
    { name: '🟡 Média', value: 'media' },
    { name: '🟠 Alta', value: 'alta' },
    { name: '🔴 Urgente', value: 'urgente' },
];
function isAdmin(interaction) {
    const member = interaction.member;
    if (!member || !('permissions' in member))
        return false;
    if (isSiteAdmin(member))
        return true;
    const perms = member.permissions;
    if (typeof perms === 'string')
        return false;
    return perms.has(PermissionFlagsBits.ManageGuild);
}
function ephemeral(embeds) {
    return { embeds, flags: MessageFlags.Ephemeral };
}
async function denyUnlessAdmin(interaction) {
    if (isAdmin(interaction))
        return true;
    await interaction.reply(ephemeral([buildErrorEmbed('Apenas administradores podem configurar o sistema de tickets.')]));
    return false;
}
/** Ticket do canal atual (comandos usados dentro do atendimento). */
function currentTicket(interaction) {
    const ticket = store.getTicketByChannel(interaction.channelId);
    if (!ticket || ticket.guild_id !== interaction.guildId)
        return null;
    return ticket;
}
async function denyUnlessStaff(interaction, ticket) {
    const settings = store.ensureSettings(interaction.guildId);
    const type = ticket?.type_id ? store.getType(interaction.guildId, ticket.type_id) : null;
    if (service.isTicketStaff(interaction.member, settings, type))
        return true;
    await interaction.reply(ephemeral([buildErrorEmbed('Apenas a equipe de suporte pode usar este comando.')]));
    return false;
}
function onOff(value) {
    return value ? 'Ativado' : 'Desativado';
}
function buildConfigEmbed(guild, settings, types) {
    const roles = settings.staff_role_ids_list.length > 0
        ? settings.staff_role_ids_list.map((id) => `<@&${id}>`).join(', ')
        : '_Nenhum — só admins atendem_';
    return new EmbedBuilder()
        .setColor(0x5b4b8a)
        .setTitle('⚙️ Configuração do sistema de tickets')
        .addFields({ name: '📢 Painel', value: settings.panel_channel_id ? `<#${settings.panel_channel_id}>` : '_não publicado_', inline: true }, { name: '📂 Categoria (abertos)', value: settings.open_category_id ? `<#${settings.open_category_id}>` : '_raiz do servidor_', inline: true }, { name: '🗃️ Categoria (fechados)', value: settings.closed_category_id ? `<#${settings.closed_category_id}>` : '_mantém no lugar_', inline: true }, { name: '📝 Canal de logs', value: settings.log_channel_id ? `<#${settings.log_channel_id}>` : '_usa CO_LOG_CHANNEL_ID_', inline: true }, { name: '📄 Canal de transcripts', value: settings.transcript_channel_id ? `<#${settings.transcript_channel_id}>` : '_mesmo canal de logs_', inline: true }, { name: '🛡️ Cargos de suporte', value: roles, inline: false }, { name: '🎫 Limite por membro', value: settings.ticket_limit === 0 ? 'Sem limite' : String(settings.ticket_limit), inline: true }, { name: '🙋 Botão assumir', value: onOff(settings.claim_enabled), inline: true }, { name: '❓ Pedir motivo ao fechar', value: onOff(settings.close_confirm), inline: true }, { name: '📬 Transcript na DM', value: onOff(settings.dm_transcript), inline: true }, {
        name: '⏰ Auto-fechar',
        value: settings.auto_close_hours > 0
            ? `${settings.auto_close_hours}h de inatividade (+${settings.auto_close_warn_hours}h após o aviso)`
            : 'Desativado',
        inline: true,
    }, { name: '🏷️ Nome do canal', value: `\`${settings.name_format}\``, inline: true }, {
        name: `📂 Assuntos (${types.length})`,
        value: types.length === 0
            ? '_Nenhum. Use `/ticket tipo adicionar`._'
            : types
                .map((type) => `\`#${type.id}\` ${type.emoji ?? '•'} **${type.label}**` +
                (type.enabled ? '' : ' _(desativado)_') +
                (type.questions.length > 0 ? ` · ${type.questions.length} pergunta(s)` : ''))
                .join('\n')
                .slice(0, 1024),
    })
        .setFooter({ text: `Servidor: ${guild.name}` });
}
const data = new SlashCommandBuilder()
    .setName('ticket')
    .setDescription('Sistema de atendimento (tickets) do servidor')
    .addSubcommand((sub) => sub
    .setName('setup')
    .setDescription('Publica o painel de atendimento em um canal')
    .addChannelOption((o) => o
    .setName('canal')
    .setDescription('Canal do painel (padrão: canal atual)')
    .addChannelTypes(ChannelType.GuildText))
    .addStringOption((o) => o.setName('titulo').setDescription('Título do painel').setMaxLength(200))
    .addStringOption((o) => o.setName('descricao').setDescription('Texto do painel (use \\n para quebrar linha)').setMaxLength(2000))
    .addStringOption((o) => o.setName('cor').setDescription('Cor do embed em hex (ex.: #5B4B8A)'))
    .addStringOption((o) => o.setName('imagem').setDescription('URL da imagem/banner do painel'))
    .addStringOption((o) => o.setName('rodape').setDescription('Texto do rodapé').setMaxLength(200)))
    .addSubcommand((sub) => sub.setName('painel').setDescription('Atualiza o painel já publicado'))
    .addSubcommand((sub) => sub
    .setName('fechar')
    .setDescription('Fecha o atendimento deste canal')
    .addStringOption((o) => o.setName('motivo').setDescription('Motivo do encerramento').setMaxLength(500)))
    .addSubcommand((sub) => sub.setName('assumir').setDescription('Assume o atendimento deste canal'))
    .addSubcommand((sub) => sub.setName('liberar').setDescription('Libera o atendimento para outro atendente'))
    .addSubcommand((sub) => sub
    .setName('adicionar')
    .setDescription('Dá acesso de um membro ao atendimento')
    .addUserOption((o) => o.setName('membro').setDescription('Quem entra no ticket').setRequired(true)))
    .addSubcommand((sub) => sub
    .setName('remover')
    .setDescription('Remove o acesso de um membro ao atendimento')
    .addUserOption((o) => o.setName('membro').setDescription('Quem sai do ticket').setRequired(true)))
    .addSubcommand((sub) => sub
    .setName('renomear')
    .setDescription('Renomeia o canal do atendimento')
    .addStringOption((o) => o.setName('nome').setDescription('Novo nome do canal').setRequired(true).setMaxLength(90)))
    .addSubcommand((sub) => sub
    .setName('prioridade')
    .setDescription('Define a prioridade do atendimento')
    .addStringOption((o) => o.setName('nivel').setDescription('Prioridade').setRequired(true).addChoices(...PRIORITY_CHOICES)))
    .addSubcommand((sub) => sub.setName('trancar').setDescription('Impede o autor de escrever no ticket'))
    .addSubcommand((sub) => sub.setName('destrancar').setDescription('Libera o autor para escrever no ticket'))
    .addSubcommand((sub) => sub.setName('transcript').setDescription('Gera o transcript HTML do atendimento atual'))
    .addSubcommand((sub) => sub.setName('info').setDescription('Mostra os detalhes do atendimento atual'))
    .addSubcommand((sub) => sub.setName('lista').setDescription('Lista os atendimentos abertos no servidor'))
    .addSubcommand((sub) => sub.setName('stats').setDescription('Estatísticas de atendimento do servidor'))
    .addSubcommandGroup((group) => group
    .setName('config')
    .setDescription('Configurações do sistema de tickets')
    .addSubcommand((sub) => sub.setName('ver').setDescription('Mostra a configuração atual'))
    .addSubcommand((sub) => sub
    .setName('categoria')
    .setDescription('Categoria onde os tickets abertos são criados')
    .addChannelOption((o) => o
    .setName('categoria')
    .setDescription('Categoria dos tickets abertos')
    .addChannelTypes(ChannelType.GuildCategory)
    .setRequired(true)))
    .addSubcommand((sub) => sub
    .setName('categoria-fechados')
    .setDescription('Categoria para onde o ticket vai ao fechar')
    .addChannelOption((o) => o
    .setName('categoria')
    .setDescription('Categoria dos tickets fechados')
    .addChannelTypes(ChannelType.GuildCategory)
    .setRequired(true)))
    .addSubcommand((sub) => sub
    .setName('canal-logs')
    .setDescription('Canal que recebe os logs de tickets')
    .addChannelOption((o) => o
    .setName('canal')
    .setDescription('Canal de logs')
    .addChannelTypes(ChannelType.GuildText)
    .setRequired(true)))
    .addSubcommand((sub) => sub
    .setName('canal-transcript')
    .setDescription('Canal que recebe os arquivos de transcript')
    .addChannelOption((o) => o
    .setName('canal')
    .setDescription('Canal de transcripts')
    .addChannelTypes(ChannelType.GuildText)
    .setRequired(true)))
    .addSubcommand((sub) => sub
    .setName('cargo-suporte')
    .setDescription('Adiciona ou remove um cargo da equipe de suporte')
    .addStringOption((o) => o
    .setName('acao')
    .setDescription('Adicionar ou remover')
    .setRequired(true)
    .addChoices({ name: 'Adicionar', value: 'add' }, { name: 'Remover', value: 'remove' }))
    .addRoleOption((o) => o.setName('cargo').setDescription('Cargo da equipe').setRequired(true)))
    .addSubcommand((sub) => sub
    .setName('limite')
    .setDescription('Máximo de tickets abertos por membro (0 = sem limite)')
    .addIntegerOption((o) => o.setName('quantidade').setDescription('Limite por membro').setRequired(true).setMinValue(0).setMaxValue(10)))
    .addSubcommand((sub) => sub
    .setName('claim')
    .setDescription('Liga/desliga o botão de assumir atendimento')
    .addBooleanOption((o) => o.setName('ativo').setDescription('Ligado ou desligado').setRequired(true)))
    .addSubcommand((sub) => sub
    .setName('motivo-fechamento')
    .setDescription('Pedir motivo ao fechar o ticket')
    .addBooleanOption((o) => o.setName('ativo').setDescription('Ligado ou desligado').setRequired(true)))
    .addSubcommand((sub) => sub
    .setName('dm-transcript')
    .setDescription('Enviar o transcript na DM de quem abriu')
    .addBooleanOption((o) => o.setName('ativo').setDescription('Ligado ou desligado').setRequired(true)))
    .addSubcommand((sub) => sub
    .setName('auto-fechar')
    .setDescription('Fecha tickets inativos automaticamente (0 = desligado)')
    .addIntegerOption((o) => o.setName('horas').setDescription('Horas sem mensagem para avisar').setRequired(true).setMinValue(0).setMaxValue(720))
    .addIntegerOption((o) => o.setName('aviso').setDescription('Horas extras após o aviso (padrão: 6)').setMinValue(1).setMaxValue(168)))
    .addSubcommand((sub) => sub
    .setName('nome-canal')
    .setDescription('Formato do nome do canal: {numero} {usuario} {tipo}')
    .addStringOption((o) => o.setName('formato').setDescription('Ex.: ticket-{numero}').setRequired(true).setMaxLength(60)))
    .addSubcommand((sub) => sub
    .setName('mensagem')
    .setDescription('Mensagem de boas-vindas dentro do ticket')
    .addStringOption((o) => o.setName('texto').setDescription('Use {usuario}, {numero} e {tipo}').setRequired(true).setMaxLength(1500))))
    .addSubcommandGroup((group) => group
    .setName('tipo')
    .setDescription('Assuntos de atendimento do painel')
    .addSubcommand((sub) => sub
    .setName('adicionar')
    .setDescription('Cria um assunto no painel')
    .addStringOption((o) => o.setName('nome').setDescription('Nome do assunto').setRequired(true).setMaxLength(80))
    .addStringOption((o) => o.setName('emoji').setDescription('Emoji do botão/menu'))
    .addStringOption((o) => o.setName('descricao').setDescription('Descrição curta').setMaxLength(100))
    .addChannelOption((o) => o
    .setName('categoria')
    .setDescription('Categoria própria deste assunto')
    .addChannelTypes(ChannelType.GuildCategory))
    .addRoleOption((o) => o.setName('cargo').setDescription('Cargo que atende este assunto'))
    .addStringOption((o) => o.setName('cor').setDescription('Cor do embed em hex'))
    .addStringOption((o) => o.setName('prioridade').setDescription('Prioridade inicial').addChoices(...PRIORITY_CHOICES)))
    .addSubcommand((sub) => sub
    .setName('editar')
    .setDescription('Edita um assunto existente')
    .addIntegerOption((o) => o.setName('id').setDescription('ID do assunto (veja em /ticket config ver)').setRequired(true))
    .addStringOption((o) => o.setName('nome').setDescription('Novo nome').setMaxLength(80))
    .addStringOption((o) => o.setName('emoji').setDescription('Novo emoji'))
    .addStringOption((o) => o.setName('descricao').setDescription('Nova descrição').setMaxLength(100))
    .addChannelOption((o) => o
    .setName('categoria')
    .setDescription('Nova categoria')
    .addChannelTypes(ChannelType.GuildCategory))
    .addRoleOption((o) => o.setName('cargo').setDescription('Novo cargo de atendimento'))
    .addStringOption((o) => o.setName('cor').setDescription('Nova cor em hex'))
    .addStringOption((o) => o.setName('prioridade').setDescription('Nova prioridade inicial').addChoices(...PRIORITY_CHOICES))
    .addBooleanOption((o) => o.setName('ativo').setDescription('Mostrar no painel'))
    .addIntegerOption((o) => o.setName('posicao').setDescription('Ordem no painel').setMinValue(0).setMaxValue(100)))
    .addSubcommand((sub) => sub
    .setName('remover')
    .setDescription('Remove um assunto do painel')
    .addIntegerOption((o) => o.setName('id').setDescription('ID do assunto').setRequired(true)))
    .addSubcommand((sub) => sub.setName('listar').setDescription('Lista os assuntos configurados'))
    .addSubcommand((sub) => sub
    .setName('pergunta-adicionar')
    .setDescription('Adiciona uma pergunta ao formulário do assunto (máx. 5)')
    .addIntegerOption((o) => o.setName('id').setDescription('ID do assunto').setRequired(true))
    .addStringOption((o) => o.setName('pergunta').setDescription('Texto da pergunta').setRequired(true).setMaxLength(45))
    .addStringOption((o) => o.setName('exemplo').setDescription('Placeholder do campo').setMaxLength(100))
    .addBooleanOption((o) => o.setName('obrigatoria').setDescription('Campo obrigatório (padrão: sim)'))
    .addBooleanOption((o) => o.setName('longa').setDescription('Resposta longa (caixa de texto grande)')))
    .addSubcommand((sub) => sub
    .setName('pergunta-limpar')
    .setDescription('Remove todas as perguntas do assunto')
    .addIntegerOption((o) => o.setName('id').setDescription('ID do assunto').setRequired(true))))
    .addSubcommandGroup((group) => group
    .setName('blacklist')
    .setDescription('Bloqueia membros de abrir atendimento')
    .addSubcommand((sub) => sub
    .setName('adicionar')
    .setDescription('Bloqueia um membro')
    .addUserOption((o) => o.setName('membro').setDescription('Quem será bloqueado').setRequired(true))
    .addStringOption((o) => o.setName('motivo').setDescription('Motivo do bloqueio').setMaxLength(200)))
    .addSubcommand((sub) => sub
    .setName('remover')
    .setDescription('Desbloqueia um membro')
    .addUserOption((o) => o.setName('membro').setDescription('Quem será desbloqueado').setRequired(true)))
    .addSubcommand((sub) => sub.setName('listar').setDescription('Lista os membros bloqueados')))
    .addSubcommandGroup((group) => group
    .setName('nota')
    .setDescription('Notas internas da equipe no atendimento')
    .addSubcommand((sub) => sub
    .setName('adicionar')
    .setDescription('Adiciona uma nota interna ao ticket atual')
    .addStringOption((o) => o.setName('texto').setDescription('Conteúdo da nota').setRequired(true).setMaxLength(500)))
    .addSubcommand((sub) => sub.setName('listar').setDescription('Lista as notas internas do ticket atual')));
async function handleSetup(interaction) {
    if (!(await denyUnlessAdmin(interaction)))
        return;
    const channel = interaction.options.getChannel('canal') ?? interaction.channel;
    if (!channel?.isTextBased?.() || !channel.isSendable?.()) {
        await interaction.reply(ephemeral([buildErrorEmbed('Escolha um canal de texto onde eu consiga enviar mensagens.')]));
        return;
    }
    const patch = {};
    const titulo = interaction.options.getString('titulo');
    const descricao = interaction.options.getString('descricao');
    const cor = interaction.options.getString('cor');
    const imagem = interaction.options.getString('imagem');
    const rodape = interaction.options.getString('rodape');
    if (titulo)
        patch.panel_title = titulo;
    if (descricao)
        patch.panel_description = descricao.replace(/\\n/g, '\n');
    if (rodape)
        patch.panel_footer = rodape;
    if (imagem) {
        if (!/^https:\/\//i.test(imagem)) {
            await interaction.reply(ephemeral([buildErrorEmbed('A imagem precisa ser uma URL `https://`.')]));
            return;
        }
        patch.panel_image = imagem;
    }
    if (cor) {
        if (!/^#[0-9a-fA-F]{6}$/.test(cor)) {
            await interaction.reply(ephemeral([buildErrorEmbed('Cor inválida. Use o formato `#5B4B8A`.')]));
            return;
        }
        patch.panel_color = cor;
    }
    store.ensureSettings(interaction.guildId);
    if (Object.keys(patch).length > 0)
        store.updateSettings(interaction.guildId, patch);
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    try {
        await service.publishPanel({ client: interaction.client, guildId: interaction.guildId, channel });
    }
    catch (error) {
        log.error('[tickets] Falha ao publicar painel:', error);
        await interaction.editReply({ embeds: [buildErrorEmbed('Não consegui publicar o painel neste canal.')] });
        return;
    }
    const types = store.listTypes(interaction.guildId, { onlyEnabled: true });
    const settings = store.getSettings(interaction.guildId);
    const pendencias = [];
    if (!settings.open_category_id)
        pendencias.push('`/ticket config categoria` — onde criar os canais');
    if (settings.staff_role_ids_list.length === 0)
        pendencias.push('`/ticket config cargo-suporte` — quem atende');
    if (!settings.log_channel_id)
        pendencias.push('`/ticket config canal-logs` — onde salvar os transcripts');
    if (types.length === 0)
        pendencias.push('`/ticket tipo adicionar` — assuntos do menu');
    await interaction.editReply({
        embeds: [
            buildSuccessEmbed('🎫 Painel publicado', `Painel de atendimento enviado em ${channel}.\n` +
                `Assuntos ativos: **${types.length}**` +
                (pendencias.length > 0 ? `\n\n**Falta configurar:**\n• ${pendencias.join('\n• ')}` : '')),
        ],
    });
}
async function handlePanelRefresh(interaction) {
    if (!(await denyUnlessAdmin(interaction)))
        return;
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const updated = await service.refreshPanel(interaction.client, interaction.guildId);
    await interaction.editReply({
        embeds: [
            updated
                ? buildSuccessEmbed('🔄 Painel atualizado', 'O painel foi atualizado com os assuntos e textos atuais.')
                : buildErrorEmbed('Não encontrei o painel publicado. Use `/ticket setup` novamente.'),
        ],
    });
}
async function handleConfig(interaction, sub) {
    if (!(await denyUnlessAdmin(interaction)))
        return;
    const guildId = interaction.guildId;
    store.ensureSettings(guildId);
    if (sub === 'ver') {
        const settings = store.getSettings(guildId);
        const types = store.listTypes(guildId);
        await interaction.reply(ephemeral([buildConfigEmbed(interaction.guild, settings, types)]));
        return;
    }
    let feedback = null;
    if (sub === 'categoria') {
        const categoria = interaction.options.getChannel('categoria', true);
        store.updateSettings(guildId, { open_category_id: categoria.id });
        feedback = `Tickets abertos vão para **${categoria.name}**.`;
    }
    else if (sub === 'categoria-fechados') {
        const categoria = interaction.options.getChannel('categoria', true);
        store.updateSettings(guildId, { closed_category_id: categoria.id });
        feedback = `Tickets fechados vão para **${categoria.name}**.`;
    }
    else if (sub === 'canal-logs') {
        const canal = interaction.options.getChannel('canal', true);
        store.updateSettings(guildId, { log_channel_id: canal.id });
        feedback = `Logs de ticket em ${canal}.`;
    }
    else if (sub === 'canal-transcript') {
        const canal = interaction.options.getChannel('canal', true);
        store.updateSettings(guildId, { transcript_channel_id: canal.id });
        feedback = `Transcripts em ${canal}.`;
    }
    else if (sub === 'cargo-suporte') {
        const acao = interaction.options.getString('acao', true);
        const cargo = interaction.options.getRole('cargo', true);
        const settings = store.getSettings(guildId);
        const atuais = new Set(settings.staff_role_ids_list);
        if (acao === 'add')
            atuais.add(cargo.id);
        else
            atuais.delete(cargo.id);
        const updated = store.setStaffRoles(guildId, [...atuais]);
        feedback =
            `${acao === 'add' ? 'Adicionado' : 'Removido'}: ${cargo}\n` +
                `Equipe atual: ${updated.staff_role_ids_list.length > 0
                    ? updated.staff_role_ids_list.map((id) => `<@&${id}>`).join(', ')
                    : '_apenas admins_'}`;
    }
    else if (sub === 'limite') {
        const quantidade = interaction.options.getInteger('quantidade', true);
        store.updateSettings(guildId, { ticket_limit: quantidade });
        feedback = quantidade === 0
            ? 'Sem limite de tickets por membro.'
            : `Cada membro pode ter **${quantidade}** ticket(s) aberto(s).`;
    }
    else if (sub === 'claim') {
        const ativo = interaction.options.getBoolean('ativo', true);
        store.updateSettings(guildId, { claim_enabled: ativo ? 1 : 0 });
        feedback = `Botão **Assumir**: **${onOff(ativo)}**.`;
    }
    else if (sub === 'motivo-fechamento') {
        const ativo = interaction.options.getBoolean('ativo', true);
        store.updateSettings(guildId, { close_confirm: ativo ? 1 : 0 });
        feedback = ativo
            ? 'Ao fechar, o bot pede o motivo em um formulário.'
            : 'O fechamento é imediato, sem pedir motivo.';
    }
    else if (sub === 'dm-transcript') {
        const ativo = interaction.options.getBoolean('ativo', true);
        store.updateSettings(guildId, { dm_transcript: ativo ? 1 : 0 });
        feedback = `Transcript na DM de quem abriu: **${onOff(ativo)}**.`;
    }
    else if (sub === 'auto-fechar') {
        const horas = interaction.options.getInteger('horas', true);
        const aviso = interaction.options.getInteger('aviso') ?? 6;
        store.updateSettings(guildId, { auto_close_hours: horas, auto_close_warn_hours: aviso });
        feedback = horas === 0
            ? 'Auto-fechamento desativado.'
            : `Aviso após **${horas}h** sem mensagem e fechamento **${aviso}h** depois.`;
    }
    else if (sub === 'nome-canal') {
        const formato = interaction.options.getString('formato', true);
        store.updateSettings(guildId, { name_format: formato });
        const exemplo = service.buildChannelName({ name_format: formato }, { number: 12, username: 'membro', typeLabel: 'suporte' });
        feedback = `Formato salvo. Exemplo: \`${exemplo}\``;
    }
    else if (sub === 'mensagem') {
        const texto = interaction.options.getString('texto', true);
        store.updateSettings(guildId, { welcome_message: texto.replace(/\\n/g, '\n') });
        feedback = 'Mensagem de boas-vindas do ticket atualizada.';
    }
    if (!feedback) {
        await interaction.reply(ephemeral([buildErrorEmbed('Subcomando de configuração desconhecido.')]));
        return;
    }
    // Atualiza o painel em segundo plano: responder primeiro evita estourar os 3s do Discord.
    void service.refreshPanel(interaction.client, guildId).catch(() => null);
    await interaction.reply(ephemeral([buildSuccessEmbed('⚙️ Configuração salva', feedback)]));
}
function parseTypeOptions(interaction) {
    const patch = {};
    const nome = interaction.options.getString('nome');
    const emoji = interaction.options.getString('emoji');
    const descricao = interaction.options.getString('descricao');
    const categoria = interaction.options.getChannel('categoria');
    const cargo = interaction.options.getRole('cargo');
    const cor = interaction.options.getString('cor');
    const prioridade = interaction.options.getString('prioridade');
    const ativo = interaction.options.getBoolean('ativo');
    const posicao = interaction.options.getInteger('posicao');
    if (nome)
        patch.label = nome;
    if (emoji)
        patch.emoji = emoji;
    if (descricao)
        patch.description = descricao;
    if (categoria)
        patch.category_id = categoria.id;
    if (cargo)
        patch.staff_role_ids = cargo.id;
    if (cor)
        patch.color = cor;
    if (prioridade)
        patch.priority = prioridade;
    if (ativo !== null)
        patch.enabled = ativo ? 1 : 0;
    if (posicao !== null)
        patch.position = posicao;
    return patch;
}
async function handleType(interaction, sub) {
    if (!(await denyUnlessAdmin(interaction)))
        return;
    const guildId = interaction.guildId;
    if (sub === 'listar') {
        const types = store.listTypes(guildId);
        await interaction.reply(ephemeral([
            types.length === 0
                ? buildErrorEmbed('Nenhum assunto criado. Use `/ticket tipo adicionar`.')
                : buildSuccessEmbed('📂 Assuntos de atendimento', types
                    .map((type) => `\`#${type.id}\` ${type.emoji ?? '•'} **${type.label}**` +
                    (type.enabled ? '' : ' _(desativado)_') +
                    (type.description ? `\n> ${type.description}` : '') +
                    (type.category_id ? `\n> Categoria: <#${type.category_id}>` : '') +
                    (type.staff_role_ids_list.length > 0
                        ? `\n> Equipe: ${type.staff_role_ids_list.map((id) => `<@&${id}>`).join(', ')}`
                        : '') +
                    `\n> Prioridade inicial: ${ui.priorityLabel(type.priority)} · Perguntas: ${type.questions.length}`)
                    .join('\n\n')
                    .slice(0, 4000)),
        ]));
        return;
    }
    const emojiInformado = interaction.options.getString('emoji');
    if ((sub === 'adicionar' || sub === 'editar') && emojiInformado && !ui.isEmojiValido(emojiInformado)) {
        await interaction.reply(ephemeral([buildErrorEmbed(`"${emojiInformado.slice(0, 40)}" não é um emoji. Use um emoji (ex.: 🛠️) ou um emoji do servidor (<:nome:id>).`)]));
        return;
    }
    if (sub === 'adicionar') {
        const nome = interaction.options.getString('nome', true);
        const type = store.addType(guildId, {
            label: nome,
            emoji: interaction.options.getString('emoji'),
            description: interaction.options.getString('descricao'),
            categoryId: interaction.options.getChannel('categoria')?.id ?? null,
            staffRoleIds: interaction.options.getRole('cargo') ? [interaction.options.getRole('cargo').id] : [],
            color: interaction.options.getString('cor'),
            priority: interaction.options.getString('prioridade') ?? 'media',
            questions: [],
        });
        // Atualiza o painel em segundo plano: responder primeiro evita estourar os 3s do Discord.
        void service.refreshPanel(interaction.client, guildId).catch(() => null);
        await interaction.reply(ephemeral([
            buildSuccessEmbed('📂 Assunto criado', `\`#${type.id}\` **${type.label}** disponível no painel.\n` +
                'Adicione perguntas com `/ticket tipo pergunta-adicionar`.'),
        ]));
        return;
    }
    const typeId = interaction.options.getInteger('id', true);
    const type = store.getType(guildId, typeId);
    if (!type) {
        await interaction.reply(ephemeral([buildErrorEmbed(`Assunto \`#${typeId}\` não encontrado.`)]));
        return;
    }
    if (sub === 'editar') {
        const patch = parseTypeOptions(interaction);
        if (Object.keys(patch).length === 0) {
            await interaction.reply(ephemeral([buildErrorEmbed('Informe ao menos um campo para alterar.')]));
            return;
        }
        const updated = store.updateType(guildId, typeId, patch);
        // Atualiza o painel em segundo plano: responder primeiro evita estourar os 3s do Discord.
        void service.refreshPanel(interaction.client, guildId).catch(() => null);
        await interaction.reply(ephemeral([
            buildSuccessEmbed('📂 Assunto atualizado', `\`#${updated.id}\` **${updated.label}** foi atualizado.`),
        ]));
        return;
    }
    if (sub === 'remover') {
        store.removeType(guildId, typeId);
        // Atualiza o painel em segundo plano: responder primeiro evita estourar os 3s do Discord.
        void service.refreshPanel(interaction.client, guildId).catch(() => null);
        await interaction.reply(ephemeral([
            buildSuccessEmbed('📂 Assunto removido', `**${type.label}** saiu do painel. Os tickets antigos continuam no histórico.`),
        ]));
        return;
    }
    if (sub === 'pergunta-adicionar') {
        if (type.questions.length >= 5) {
            await interaction.reply(ephemeral([buildErrorEmbed('O Discord permite no máximo **5 perguntas** por formulário.')]));
            return;
        }
        const questions = [
            ...type.questions,
            {
                label: interaction.options.getString('pergunta', true),
                placeholder: interaction.options.getString('exemplo') ?? null,
                required: interaction.options.getBoolean('obrigatoria') ?? true,
                longo: interaction.options.getBoolean('longa') ?? false,
            },
        ];
        store.updateType(guildId, typeId, { questions: JSON.stringify(questions) });
        await interaction.reply(ephemeral([
            buildSuccessEmbed('📝 Pergunta adicionada', `**${type.label}** agora tem **${questions.length}** pergunta(s) no formulário.`),
        ]));
        return;
    }
    if (sub === 'pergunta-limpar') {
        store.updateType(guildId, typeId, { questions: '[]' });
        await interaction.reply(ephemeral([
            buildSuccessEmbed('📝 Perguntas removidas', `**${type.label}** volta a abrir ticket direto, sem formulário.`),
        ]));
        return;
    }
    await interaction.reply(ephemeral([buildErrorEmbed('Subcomando de assunto desconhecido.')]));
}
async function handleBlacklist(interaction, sub) {
    if (!(await denyUnlessAdmin(interaction)))
        return;
    const guildId = interaction.guildId;
    if (sub === 'listar') {
        const rows = store.listBlacklist(guildId);
        await interaction.reply(ephemeral([
            rows.length === 0
                ? buildSuccessEmbed('🚫 Blacklist', 'Nenhum membro bloqueado.')
                : buildSuccessEmbed('🚫 Blacklist', rows
                    .map((row) => `<@${row.user_id}>${row.reason ? ` — ${row.reason}` : ''}`)
                    .join('\n')
                    .slice(0, 4000)),
        ]));
        return;
    }
    const membro = interaction.options.getUser('membro', true);
    if (sub === 'adicionar') {
        const motivo = interaction.options.getString('motivo');
        store.addToBlacklist(guildId, membro.id, motivo, interaction.user.id);
        await interaction.reply(ephemeral([
            buildSuccessEmbed('🚫 Membro bloqueado', `${membro} não pode mais abrir atendimentos.` + (motivo ? `\nMotivo: ${motivo}` : '')),
        ]));
        return;
    }
    const removed = store.removeFromBlacklist(guildId, membro.id);
    await interaction.reply(ephemeral([
        removed
            ? buildSuccessEmbed('✅ Membro liberado', `${membro} pode abrir atendimentos novamente.`)
            : buildErrorEmbed(`${membro} não estava na blacklist.`),
    ]));
}
async function handleNote(interaction, sub) {
    const ticket = currentTicket(interaction);
    if (!ticket) {
        await interaction.reply(ephemeral([buildErrorEmbed('Use este comando dentro de um canal de atendimento.')]));
        return;
    }
    if (!(await denyUnlessStaff(interaction, ticket)))
        return;
    if (sub === 'adicionar') {
        const texto = interaction.options.getString('texto', true);
        store.addNote(ticket.id, interaction.user.id, interaction.user.tag, texto);
        await interaction.reply(ephemeral([
            buildSuccessEmbed('📝 Nota interna salva', 'A nota fica visível só para a equipe em `/ticket nota listar`.'),
        ]));
        return;
    }
    const notes = store.listNotes(ticket.id);
    await interaction.reply(ephemeral([
        notes.length === 0
            ? buildSuccessEmbed('📝 Notas internas', 'Nenhuma nota neste atendimento.')
            : buildSuccessEmbed(`📝 Notas de ${ui.ticketTag(ticket)}`, notes
                .map((note) => `**${note.author_tag ?? note.author_id}**\n> ${note.content}`)
                .join('\n\n')
                .slice(0, 4000)),
    ]));
}
async function handleTicketAction(interaction, sub) {
    const ticket = currentTicket(interaction);
    if (!ticket) {
        await interaction.reply(ephemeral([buildErrorEmbed('Use este comando dentro de um canal de atendimento.')]));
        return;
    }
    const settings = store.ensureSettings(interaction.guildId);
    const type = ticket.type_id ? store.getType(interaction.guildId, ticket.type_id) : null;
    const isStaff = service.isTicketStaff(interaction.member, settings, type);
    if (sub === 'info') {
        const notes = store.listNotes(ticket.id);
        const participants = store.listParticipants(ticket.id);
        await interaction.reply(ephemeral([
            new EmbedBuilder()
                .setColor(0x5b4b8a)
                .setTitle(`🎫 Ticket ${ui.ticketTag(ticket)}`)
                .addFields({ name: 'Autor', value: `<@${ticket.user_id}>`, inline: true }, { name: 'Assunto', value: ticket.type_label ?? 'Geral', inline: true }, { name: 'Status', value: ticket.status, inline: true }, { name: 'Prioridade', value: ui.priorityLabel(ticket.priority), inline: true }, {
                name: 'Atendente',
                value: ticket.claimed_by ? `<@${ticket.claimed_by}>` : '_ninguém_',
                inline: true,
            }, { name: 'Trancado', value: ticket.locked ? 'Sim' : 'Não', inline: true }, { name: 'Aberto em', value: formatDiscordTimestampFull(service.parseSqlDate(ticket.created_at)?.toISOString()), inline: false }, { name: 'Mensagens', value: String(ticket.message_count), inline: true }, { name: 'Convidados', value: String(participants.length), inline: true }, { name: 'Notas internas', value: String(notes.length), inline: true }),
        ]));
        return;
    }
    if (sub === 'fechar') {
        if (interaction.user.id !== ticket.user_id && !isStaff) {
            await interaction.reply(ephemeral([buildErrorEmbed('Só o autor do ticket ou a equipe podem fechar.')]));
            return;
        }
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });
        try {
            const { ticket: closed, transcript } = await service.closeTicket({
                client: interaction.client,
                ticket,
                closerId: interaction.user.id,
                reason: interaction.options.getString('motivo'),
            });
            await interaction.editReply({
                embeds: [
                    buildSuccessEmbed('🔒 Atendimento fechado', `Ticket ${ui.ticketTag(closed)} encerrado.` +
                        (transcript ? `\nTranscript com **${transcript.messageCount}** mensagem(ns).` : '')),
                ],
            });
        }
        catch (error) {
            await interaction.editReply({ embeds: [buildErrorEmbed(error.message ?? 'Falha ao fechar.')] });
        }
        return;
    }
    if (!isStaff) {
        await interaction.reply(ephemeral([buildErrorEmbed('Apenas a equipe de suporte pode usar este comando.')]));
        return;
    }
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    try {
        if (sub === 'assumir') {
            const updated = await service.claimTicket({
                client: interaction.client,
                ticket,
                staffId: interaction.user.id,
            });
            await interaction.editReply({
                embeds: [buildSuccessEmbed('🙋 Ticket assumido', `Você está atendendo ${ui.ticketTag(updated)}.`)],
            });
            return;
        }
        if (sub === 'liberar') {
            const updated = await service.unclaimTicket({
                client: interaction.client,
                ticket,
                staffId: interaction.user.id,
            });
            await interaction.editReply({
                embeds: [buildSuccessEmbed('🙌 Ticket liberado', `${ui.ticketTag(updated)} voltou para a fila.`)],
            });
            return;
        }
        if (sub === 'adicionar' || sub === 'remover') {
            const membro = interaction.options.getUser('membro', true);
            await service.setTicketMember({
                client: interaction.client,
                ticket,
                userId: membro.id,
                add: sub === 'adicionar',
                staffId: interaction.user.id,
            });
            await interaction.editReply({
                embeds: [
                    buildSuccessEmbed(sub === 'adicionar' ? '👥 Membro adicionado' : '👥 Membro removido', `${membro} ${sub === 'adicionar' ? 'agora vê' : 'não vê mais'} este atendimento.`),
                ],
            });
            return;
        }
        if (sub === 'renomear') {
            const nome = service.slugify(interaction.options.getString('nome', true));
            await interaction.channel.setName(nome.slice(0, 95));
            await interaction.editReply({
                embeds: [buildSuccessEmbed('🏷️ Canal renomeado', `Novo nome: \`${nome}\`.`)],
            });
            return;
        }
        if (sub === 'prioridade') {
            const nivel = interaction.options.getString('nivel', true);
            await service.setPriority({
                client: interaction.client,
                ticket,
                priority: nivel,
                staffId: interaction.user.id,
            });
            await interaction.editReply({
                embeds: [buildSuccessEmbed('🚦 Prioridade definida', `Agora: **${ui.priorityLabel(nivel)}**.`)],
            });
            return;
        }
        if (sub === 'trancar' || sub === 'destrancar') {
            await service.setLock({
                client: interaction.client,
                ticket,
                locked: sub === 'trancar',
                staffId: interaction.user.id,
            });
            await interaction.editReply({
                embeds: [
                    buildSuccessEmbed(sub === 'trancar' ? '🔒 Ticket trancado' : '🔓 Ticket destrancado', sub === 'trancar'
                        ? 'O autor não pode enviar mensagens até destrancar.'
                        : 'O autor voltou a escrever no canal.'),
                ],
            });
            return;
        }
        if (sub === 'transcript') {
            const transcript = await service.buildTranscriptFor(interaction.client, ticket, interaction.channel);
            store.setTranscript(ticket.id, transcript.filename, transcript.url);
            await interaction.editReply({
                embeds: [
                    buildSuccessEmbed('📄 Transcript gerado', `${transcript.messageCount} mensagem(ns) exportada(s).` +
                        (transcript.url ? `\n[Abrir no navegador](${transcript.url})` : '')),
                ],
                files: [new AttachmentBuilder(transcript.filePath, { name: transcript.filename })],
            });
            return;
        }
        await interaction.editReply({ embeds: [buildErrorEmbed('Subcomando desconhecido.')] });
    }
    catch (error) {
        if (!(error instanceof service.TicketError))
            log.error(`[tickets] Falha em /ticket ${sub}:`, error);
        await interaction.editReply({
            embeds: [buildErrorEmbed(error instanceof Error ? error.message : 'Falha ao executar a ação.')],
        });
    }
}
async function handleList(interaction) {
    const settings = store.ensureSettings(interaction.guildId);
    if (!service.isTicketStaff(interaction.member, settings, null)) {
        await interaction.reply(ephemeral([buildErrorEmbed('Apenas a equipe de suporte pode ver a fila.')]));
        return;
    }
    const tickets = store.listOpenTickets(interaction.guildId);
    await interaction.reply(ephemeral([
        tickets.length === 0
            ? buildSuccessEmbed('🎫 Fila de atendimento', 'Nenhum ticket aberto agora.')
            : buildSuccessEmbed(`🎫 ${tickets.length} atendimento(s) aberto(s)`, tickets
                .map((ticket) => `${ui.ticketTag(ticket)} · ${ticket.channel_id ? `<#${ticket.channel_id}>` : 'canal removido'} · ` +
                `<@${ticket.user_id}> · ${ui.priorityLabel(ticket.priority)} · ` +
                (ticket.claimed_by ? `<@${ticket.claimed_by}>` : '_sem atendente_'))
                .join('\n')
                .slice(0, 4000)),
    ]));
}
async function handleStats(interaction) {
    const settings = store.ensureSettings(interaction.guildId);
    if (!service.isTicketStaff(interaction.member, settings, null)) {
        await interaction.reply(ephemeral([buildErrorEmbed('Apenas a equipe de suporte pode ver as estatísticas.')]));
        return;
    }
    const stats = store.getStats(interaction.guildId);
    const tempo = stats.tempoMedioSegundos
        ? `${Math.floor(stats.tempoMedioSegundos / 3600)}h ${Math.floor((stats.tempoMedioSegundos % 3600) / 60)}min`
        : '—';
    const embed = new EmbedBuilder()
        .setColor(0x5b4b8a)
        .setTitle('📊 Estatísticas de atendimento')
        .addFields({ name: 'Total', value: String(stats.total), inline: true }, { name: 'Abertos', value: String(stats.abertos), inline: true }, { name: 'Fechados', value: String(stats.fechados + stats.excluidos), inline: true }, { name: '⏱️ Tempo médio até fechar', value: tempo, inline: false }, {
        name: '🏅 Equipe (tickets fechados)',
        value: stats.staffRanking.length > 0
            ? stats.staffRanking.map((row, i) => `${i + 1}. <@${row.user_id}> — **${row.qtd}**`).join('\n')
            : '_sem dados_',
        inline: false,
    }, {
        name: '📂 Por assunto',
        value: stats.byType.length > 0
            ? stats.byType.map((row) => `${row.label} — **${row.qtd}**`).join('\n')
            : '_sem dados_',
        inline: false,
    });
    await interaction.reply(ephemeral([embed]));
}
const ticketCommand = {
    data,
    execute: async (interaction) => {
        if (!interaction.guildId) {
            await interaction.reply(ephemeral([buildErrorEmbed('Use este comando dentro de um servidor.')]));
            return;
        }
        const group = interaction.options.getSubcommandGroup(false);
        const sub = interaction.options.getSubcommand(true);
        if (group === 'config') {
            await handleConfig(interaction, sub);
            return;
        }
        if (group === 'tipo') {
            await handleType(interaction, sub);
            return;
        }
        if (group === 'blacklist') {
            await handleBlacklist(interaction, sub);
            return;
        }
        if (group === 'nota') {
            await handleNote(interaction, sub);
            return;
        }
        if (sub === 'setup') {
            await handleSetup(interaction);
            return;
        }
        if (sub === 'painel') {
            await handlePanelRefresh(interaction);
            return;
        }
        if (sub === 'lista') {
            await handleList(interaction);
            return;
        }
        if (sub === 'stats') {
            await handleStats(interaction);
            return;
        }
        await handleTicketAction(interaction, sub);
    },
};
module.exports = { ticketCommand };
