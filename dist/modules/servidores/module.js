"use strict";
/**
 * Palpito público: cada servidor que adiciona o bot joga a mesma liga global.
 *   /servidor   (Gerenciar Servidor) canais, cargos e republicar a rodada aqui
 *   /parceiros  (equipe do servidor oficial) aprovar servidores cujos eventos/quiz/relâmpago dão pontos
 * Ao entrar num servidor, o bot se apresenta e explica o passo a passo. A cada 15 min, a rodada aberta
 * é levada a servidores novos ou que acabaram de configurar o canal.
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.servidoresModule = void 0;
const discord_js_1 = require("discord.js");
const node_cron_1 = __importDefault(require("node-cron"));
const config_1 = require("../../config");
const L = require("../../services/liga");
const configService_1 = require("../../services/configService");
const rodadaService_1 = require("../../services/rodadaService");
const publicarRodada_1 = require("../../services/publicarRodada");
const maintenanceMode_1 = require("../../services/maintenanceMode");
const logger_1 = require("../../utils/logger");

const COR = 0xf7b731;
const VERDE = 0x2ecc71;
const efemero = { flags: discord_js_1.MessageFlags.Ephemeral };
const aviso = (t, cor = 0xe74c3c) => new discord_js_1.EmbedBuilder().setColor(cor).setDescription(t);
const canal = (id) => (id ? `<#${id}>` : '_não configurado_');
const cargo = (id) => (id ? `<@&${id}>` : '_nenhum_');
const site = () => config_1.env.publicSiteUrl || null;
const TIPOS_CANAL = [discord_js_1.ChannelType.GuildText, discord_js_1.ChannelType.GuildAnnouncement];

function embedServidor(guild) {
    const cfg = configService_1.configService.getOrCreate(guild.id);
    const s = L.getServidor(guild.id);
    const oficial = L.ehOficial(guild.id);
    const r = rodadaService_1.rodadaService.getRodadaAberta(L.ligaId());
    const pub = r ? L.db().prepare(`SELECT 1 FROM rodada_publicacoes WHERE rodada_id = ? AND guild_id = ?`).get(r.id, guild.id) : null;
    return new discord_js_1.EmbedBuilder().setColor(COR).setTitle(`⚙️ Palpito em ${guild.name}`)
        .setDescription([
        oficial ? '⭐ **Servidor oficial** da liga.' : `Este servidor joga a **liga global do Palpito**: mesma rodada, mesmos pontos e o mesmo ranking de todos os servidores.${Number(s.parceiro) ? '\n🤝 **Servidor parceiro:** eventos, quiz, relâmpago e bingo daqui dão pontos da liga.' : ''}`,
        '',
        `⚽ Canal de palpites: ${canal(cfg.canal_palpites_id)}`,
        `📋 Canal de resultados: ${canal(cfg.canal_resultados_id)}${cfg.canal_resultados_id ? '' : ' (usa o de palpites)'}`,
        oficial ? null : `📣 Canal de anúncios (rei da rodada, divisões, copa, resumo): ${canal(s.canal_anuncios_id)}`,
        oficial ? null : `🔴 Canal de gols ao vivo: ${canal(s.canal_ao_vivo_id)}`,
        `🔔 Cargo marcado quando a rodada abre: ${cargo(cfg.cargo_palpites_id)}`,
        oficial ? null : `👑 Cargo do Rei da rodada: ${cargo(s.cargo_rei_id)}`,
        '',
        r ? `Rodada aberta: **${r.numero_rodada}ª** · ${oficial || pub ? 'publicada aqui ✅' : 'ainda não publicada aqui'}` : 'Nenhuma rodada aberta agora.',
        oficial ? null : `\nPrecisa de ajuda ou quer virar parceiro? [Servidor oficial do Palpito](${config_1.env.servidorOficialUrl})`,
    ].filter((x) => x !== null).join('\n'));
}
function passoAPasso(guild) {
    const s = site();
    return new discord_js_1.EmbedBuilder().setColor(COR).setTitle('⚽ Olá! Eu sou o Palpito')
        .setDescription([
        'O bolão do **Brasileirão** jogado por comunidades no Discord. Todo mundo, de todos os servidores, palpita na mesma rodada e disputa o mesmo ranking.',
        '',
        '**Para começar (admins do servidor):**',
        '**1.** `/servidor canais palpites:#canal` define onde a rodada aparece (dá para escolher resultados, anúncios e gols ao vivo também).',
        '**2.** `/setup-painel` publica a **Central do Palpito**: botões para palpitar e usar tudo sem digitar comandos. Fixe a mensagem.',
        '**3.** Pronto! A rodada aberta chega no canal em até 15 minutos, e as próximas chegam sozinhas.',
        '',
        '**Para todo mundo:** `/palpite`, `/perfil`, `/ranking`, `/ajuda`.',
        `\nDúvidas, suporte e novidades: [servidor oficial do Palpito](${config_1.env.servidorOficialUrl}).`,
        s ? `\nSite: ${s} · palpite pelo navegador em ${s}/palpites` : '',
    ].join('\n'))
        .setFooter({ text: `Servidor: ${guild.name}` });
}

const servidorCommand = {
    data: new discord_js_1.SlashCommandBuilder().setName('servidor').setDescription('Configura o Palpito neste servidor (canais e cargos)')
        .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.ManageGuild)
        .setDMPermission(false)
        .addSubcommand((s) => s.setName('ver').setDescription('Mostra como o Palpito está configurado aqui'))
        .addSubcommand((s) => s.setName('canais').setDescription('Canais da rodada, resultados, anúncios e gols ao vivo')
        .addChannelOption((o) => o.setName('palpites').setDescription('Onde a rodada aparece com os botões de palpite').addChannelTypes(...TIPOS_CANAL))
        .addChannelOption((o) => o.setName('resultados').setDescription('Onde saem os resultados (padrão: o de palpites)').addChannelTypes(...TIPOS_CANAL))
        .addChannelOption((o) => o.setName('anuncios').setDescription('Rei da rodada, divisões, copa e resumo da semana').addChannelTypes(...TIPOS_CANAL))
        .addChannelOption((o) => o.setName('ao-vivo').setDescription('Gols e fim de jogo durante a rodada').addChannelTypes(...TIPOS_CANAL)))
        .addSubcommand((s) => s.setName('cargos').setDescription('Cargos usados pelo Palpito')
        .addRoleOption((o) => o.setName('palpites').setDescription('Marcado quando a rodada abre'))
        .addRoleOption((o) => o.setName('rei').setDescription('Dado ao Rei da rodada que for membro daqui'))
        .addBooleanOption((o) => o.setName('limpar').setDescription('Tirar os cargos configurados')))
        .addSubcommand((s) => s.setName('publicar-rodada').setDescription('Publica a rodada aberta no canal de palpites daqui')),
    execute: async (i) => {
        if (!i.guild)
            return i.reply({ embeds: [aviso('Use dentro de um servidor.')], ...efemero });
        const sub = i.options.getSubcommand();
        L.registrarServidor(i.guild);
        const oficial = L.ehOficial(i.guildId);
        if (sub === 'canais') {
            const p = i.options.getChannel('palpites');
            const r = i.options.getChannel('resultados');
            const a = i.options.getChannel('anuncios');
            const v = i.options.getChannel('ao-vivo');
            const campos = {};
            if (p)
                campos.canal_palpites_id = p.id;
            if (r)
                campos.canal_resultados_id = r.id;
            if (Object.keys(campos).length)
                configService_1.configService.update(i.guildId, campos);
            if (!oficial)
                L.setServidor(i.guildId, { canal_anuncios_id: a?.id, canal_ao_vivo_id: v?.id });
            else if (a || v)
                return i.reply({ embeds: [aviso('No servidor oficial, anúncios e gols ao vivo ficam em `/comunidade-config canal-resumo` e `/equipe canais`.', COR), embedServidor(i.guild)], ...efemero });
            let extra = '';
            if (p && !oficial) {
                const rodada = rodadaService_1.rodadaService.getRodadaAberta(L.ligaId());
                if (rodada) {
                    try {
                        await (0, publicarRodada_1.publicarRodadaNoServidor)(i.client, rodada, rodadaService_1.rodadaService.getPartidasRodada(rodada.id), i.guildId);
                        extra = `\n✅ A ${rodada.numero_rodada}ª rodada já foi publicada em ${canal(p.id)}.`;
                    }
                    catch (e) {
                        extra = `\n⚠️ Não consegui publicar a rodada em ${canal(p.id)}: ${e.message} Confira se eu posso ver o canal, enviar mensagens e inserir links.`;
                    }
                }
            }
            return i.reply({ embeds: [aviso(`✅ Canais salvos.${extra}`, VERDE), embedServidor(i.guild)], ...efemero });
        }
        if (sub === 'cargos') {
            if (i.options.getBoolean('limpar')) {
                configService_1.configService.update(i.guildId, { cargo_palpites_id: null });
                L.setServidor(i.guildId, { cargo_rei_id: null });
            }
            else {
                const p = i.options.getRole('palpites');
                const r = i.options.getRole('rei');
                if (p)
                    configService_1.configService.update(i.guildId, { cargo_palpites_id: p.id });
                if (r) {
                    if (oficial)
                        return i.reply({ embeds: [aviso('No servidor oficial, o cargo do rei fica em `/config-jogos rei`.', COR)], ...efemero });
                    const eu = i.guild.members.me;
                    if (eu && r.position >= eu.roles.highest.position)
                        return i.reply({ embeds: [aviso(`❌ Coloque o cargo ${cargo(r.id)} abaixo do meu cargo nas configurações do servidor, senão não consigo dá-lo.`)], ...efemero });
                    L.setServidor(i.guildId, { cargo_rei_id: r.id });
                }
            }
            return i.reply({ embeds: [aviso('✅ Cargos salvos.', VERDE), embedServidor(i.guild)], ...efemero });
        }
        if (sub === 'publicar-rodada') {
            const rodada = rodadaService_1.rodadaService.getRodadaAberta(L.ligaId());
            if (!rodada)
                return i.reply({ embeds: [aviso('Não há rodada aberta agora. Ela chega sozinha quando abrir.', COR)], ...efemero });
            if (oficial)
                return i.reply({ embeds: [aviso('No servidor oficial, use `/reenviar-rodada`.', COR)], ...efemero });
            try {
                const msg = await (0, publicarRodada_1.publicarRodadaNoServidor)(i.client, rodada, rodadaService_1.rodadaService.getPartidasRodada(rodada.id), i.guildId);
                return i.reply({ embeds: [aviso(`✅ ${rodada.numero_rodada}ª rodada publicada. [Ver mensagem](${msg.url})`, VERDE)], ...efemero });
            }
            catch (e) {
                return i.reply({ embeds: [aviso(`❌ ${e.message}`)], ...efemero });
            }
        }
        return i.reply({ embeds: [embedServidor(i.guild)], ...efemero });
    },
};

const parceirosCommand = {
    data: new discord_js_1.SlashCommandBuilder().setName('parceiros').setDescription('(Equipe oficial) Servidores parceiros: eventos, quiz e relâmpago de lá dão pontos')
        .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.ManageGuild)
        .setDMPermission(false)
        .addSubcommand((s) => s.setName('lista').setDescription('Servidores com o Palpito e quem é parceiro'))
        .addSubcommand((s) => s.setName('adicionar').setDescription('Torna um servidor parceiro')
        .addStringOption((o) => o.setName('servidor').setDescription('ID do servidor').setRequired(true).setMinLength(15).setMaxLength(22)))
        .addSubcommand((s) => s.setName('remover').setDescription('Tira um servidor da lista de parceiros')
        .addStringOption((o) => o.setName('servidor').setDescription('ID do servidor').setRequired(true).setMinLength(15).setMaxLength(22))),
    execute: async (i) => {
        const sub = i.options.getSubcommand();
        if (sub === 'lista') {
            const lista = L.servidoresAtivos().filter((s) => !L.ehOficial(s.guild_id));
            const linhas = lista.slice(0, 40).map((s) => `${Number(s.parceiro) ? '🤝' : '▫️'} **${String(s.nome ?? '?').replace(/([*_`~|>\\])/g, '\\$1')}** · \`${s.guild_id}\`${s.membros ? ` · ${s.membros} membros` : ''}`);
            return i.reply({
                embeds: [new discord_js_1.EmbedBuilder().setColor(COR).setTitle(`🌐 Servidores com o Palpito: ${lista.length}`)
                        .setDescription(linhas.join('\n') || '_Só o servidor oficial por enquanto._')
                        .setFooter({ text: '🤝 = parceiro (eventos, quiz, relâmpago e bingo de lá dão pontos da liga)' })],
                ...efemero,
            });
        }
        const id = i.options.getString('servidor', true).trim();
        if (!/^\d{15,22}$/.test(id))
            return i.reply({ embeds: [aviso('❌ ID inválido. No Discord: clique com o botão direito no servidor → Copiar ID.')], ...efemero });
        if (L.ehOficial(id))
            return i.reply({ embeds: [aviso('O servidor oficial já pode tudo.', COR)], ...efemero });
        const s = L.setServidor(id, { parceiro: sub === 'adicionar' ? 1 : 0 });
        return i.reply({ embeds: [aviso(sub === 'adicionar' ? `✅ **${s.nome ?? id}** agora é parceiro.` : `**${s.nome ?? id}** deixou de ser parceiro.`, VERDE)], ...efemero });
    },
};

/* ================================================================ /dono */
const POR_PAGINA = 25;
const dono = (id) => require("../../services/maintenanceMode").isMaintenanceOwner(id);
const escapar = (t) => String(t ?? '').replace(/([*_`~|>\\])/g, '\\$1');
/** Lista de todos os servidores onde o bot está, com menus para escolher o oficial e o do CHZ. */
function telaDono(client, pagina = 0) {
    const todos = [...client.guilds.cache.values()].sort((a, b) => (b.memberCount ?? 0) - (a.memberCount ?? 0));
    const paginas = Math.max(1, Math.ceil(todos.length / POR_PAGINA));
    pagina = Math.min(Math.max(0, pagina), paginas - 1);
    const fatia = todos.slice(pagina * POR_PAGINA, (pagina + 1) * POR_PAGINA);
    const marca = (g) => `${L.ehOficial(g.id) ? '⭐' : ''}${L.ehChz(g.id) ? '💰' : ''}${Number(L.getServidor(g.id).parceiro) ? '🤝' : ''}`;
    const oficial = client.guilds.cache.get(L.ligaId());
    const chz = client.guilds.cache.get(L.chzId());
    const e = new discord_js_1.EmbedBuilder().setColor(COR).setTitle(`👑 Painel do dono · ${todos.length} servidores`)
        .setDescription([
        `⭐ **Servidor oficial** (dono da liga): ${oficial ? escapar(oficial.name) : L.ligaId() ? `\`${L.ligaId()}\` (o bot não está nele)` : '_nenhum_'}`,
        `💰 **Servidor do CHZ:** ${chz ? escapar(chz.name) : L.chzId() ? `\`${L.chzId()}\` (o bot não está nele)` : '_nenhum_'}`,
        '',
        ...fatia.map((g) => `${marca(g) || '▫️'} **${escapar(g.name)}** · ${(g.memberCount ?? 0).toLocaleString('pt-BR')} membros · \`${g.id}\``),
        paginas > 1 ? `\nPágina ${pagina + 1} de ${paginas}` : '',
    ].join('\n').slice(0, 4000))
        .setFooter({ text: '⭐ oficial · 💰 CHZ · 🤝 parceiro. Trocar o oficial leva as rodadas e as regras da liga junto.' });
    const opcoes = (atual) => fatia.map((g) => ({ label: g.name.slice(0, 100), description: `${(g.memberCount ?? 0).toLocaleString('pt-BR')} membros · ${g.id}`.slice(0, 100), value: g.id, default: g.id === atual }));
    const comps = [];
    if (fatia.length) {
        comps.push(new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.StringSelectMenuBuilder().setCustomId(`dono:oficial:${pagina}`).setPlaceholder('⭐ Escolher o servidor oficial da liga').addOptions(opcoes(L.ligaId()))));
        comps.push(new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.StringSelectMenuBuilder().setCustomId(`dono:chz:${pagina}`).setPlaceholder('💰 Escolher o servidor do CHZ').addOptions(opcoes(L.chzId()))));
    }
    if (paginas > 1) {
        comps.push(new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.ButtonBuilder().setCustomId(`dono:pagina:${pagina - 1}`).setLabel('Anteriores').setStyle(discord_js_1.ButtonStyle.Secondary).setDisabled(pagina === 0), new discord_js_1.ButtonBuilder().setCustomId(`dono:pagina:${pagina + 1}`).setLabel('Próximos').setStyle(discord_js_1.ButtonStyle.Secondary).setDisabled(pagina >= paginas - 1)));
    }
    return { embeds: [e], components: comps };
}
function telaConfirmarOficial(client, para) {
    const pv = L.previaMudanca(para);
    const nome = (id) => escapar(client.guilds.cache.get(id)?.name ?? id ?? '—');
    return {
        embeds: [new discord_js_1.EmbedBuilder().setColor(0xe67e22).setTitle('⭐ Trocar o servidor oficial?')
                .setDescription([
                `De **${nome(pv.de)}** para **${nome(para)}**.`,
                '',
                `• As **${pv.rodadas} rodadas** da liga, os palpites e as regras de pontuação passam para o novo oficial.`,
                pv.rodadaAberta ? `• A ${pv.rodadaAberta}ª rodada (aberta) continua valendo; o antigo mantém a mensagem dele.` : null,
                '• Os comandos da equipe da liga (abrir rodada, pontos, prêmios, copa, /equipe...) passam a aparecer só no novo oficial.',
                `• **${nome(pv.de)}** vira parceiro e continua jogando, com os canais e cargos dele.`,
                `• O CHZ fica em **${nome(pv.chzFica ?? pv.de)}**.`,
                '',
                'No novo oficial, configure depois: `/servidor canais`, `/config auto-abrir-rodada`, `/comunidade-config canal-resumo` e `/equipe canais`.',
            ].filter((x) => x !== null).join('\n'))],
        components: [new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.ButtonBuilder().setCustomId(`dono:confirmar:${para}`).setLabel('Trocar o servidor oficial').setStyle(discord_js_1.ButtonStyle.Danger), new discord_js_1.ButtonBuilder().setCustomId('dono:pagina:0').setLabel('Cancelar').setStyle(discord_js_1.ButtonStyle.Secondary))],
    };
}
const donoCommand = {
    data: new discord_js_1.SlashCommandBuilder().setName('dono').setDescription('(Dono do bot) Servidores do Palpito: escolher o oficial e o do CHZ')
        .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.Administrator),
    execute: async (i) => {
        if (!dono(i.user.id))
            return i.reply({ embeds: [aviso('❌ Só o dono do bot usa este comando.')], ...efemero });
        return i.reply({ ...telaDono(i.client), ...efemero });
    },
};
async function lidarDono(i) {
    if (!dono(i.user.id))
        return i.reply({ embeds: [aviso('❌ Só o dono do bot usa este painel.')], ...efemero });
    const [, acao, arg] = i.customId.split(':');
    if (acao === 'pagina')
        return i.update(telaDono(i.client, Number(arg) || 0));
    if (acao === 'oficial') {
        const id = i.values[0];
        if (L.ehOficial(id))
            return i.update(telaDono(i.client, Number(arg) || 0));
        return i.update(telaConfirmarOficial(i.client, id));
    }
    if (acao === 'chz') {
        L.definirChz(i.values[0]);
        await require("../../events/ready").sincronizarComandos(i.client, true);
        const t = telaDono(i.client, Number(arg) || 0);
        t.embeds.unshift(aviso(`✅ O CHZ agora funciona só em **${escapar(i.client.guilds.cache.get(i.values[0])?.name ?? i.values[0])}**. Os comandos de CHZ foram registrados lá (podem levar alguns minutos para aparecer).`, VERDE));
        return i.update(t);
    }
    if (acao === 'confirmar') {
        if (!i.client.guilds.cache.has(arg))
            return i.update({ embeds: [aviso('❌ O bot não está mais nesse servidor.')], components: [] });
        try {
            const r = L.moverLiga(arg);
            await require("../../events/ready").sincronizarComandos(i.client, true);
            const t = telaDono(i.client, 0);
            t.embeds.unshift(aviso(`✅ Liga movida para **${escapar(i.client.guilds.cache.get(r.para)?.name)}**. Os comandos da equipe da liga foram registrados lá (podem levar alguns minutos). Agora configure os canais no novo oficial.`, VERDE));
            logger_1.log.warn(`[palpito] Servidor oficial trocado de ${r.de} para ${r.para} por ${i.user.id}`);
            return i.update(t);
        }
        catch (e) {
            return i.update({ embeds: [aviso(`❌ ${e.message}`)], components: [] });
        }
    }
    return false;
}

/* ================================================================ configuração inicial do oficial */
const nomeLimpo = (s) => String(s ?? '').normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, '').toLowerCase();
/**
 * Na primeira vez que o bot liga no servidor oficial (config.servidorOficialId), sem ninguém ter
 * escolhido outro com /dono: leva a liga para lá (o antigo vira parceiro e fica com o CHZ), liga os
 * canais e cargos pelo nome e publica a Central. Roda uma vez só (marca em liga_definicoes).
 */
async function configurarOficialInicial(client) {
    const alvo = config_1.env.servidorOficialId;
    if (!alvo || L.defs().oficial_inicial_feito || L.defs().oficial)
        return null;
    const guild = client.guilds.cache.get(alvo);
    if (!guild)
        return null;
    const feito = [];
    if (!L.ehOficial(alvo)) {
        const r = L.moverLiga(alvo);
        feito.push(`liga movida de ${r.de ?? 'nenhum'} para ${alvo}`);
    }
    else
        L.definir('oficial', alvo);
    const canais = await guild.channels.fetch().catch(() => guild.channels.cache);
    const cargos = await guild.roles.fetch().catch(() => guild.roles.cache);
    const canal = (nome) => [...canais.values()].find((c) => c && c.type !== discord_js_1.ChannelType.GuildCategory && nomeLimpo(c.name) === nomeLimpo(nome))?.id ?? null;
    const cargo = (nome) => [...cargos.values()].find((r) => nomeLimpo(r.name) === nomeLimpo(nome))?.id ?? null;
    const ids = {
        rodada: canal('rodada'), resultados: canal('resultados'), anuncios: canal('rei-e-rankings'), alertas: canal('alertas'),
        backup: canal('backup'), aoVivo: canal('ao-vivo'), central: canal('central-do-palpito'), palpiteiro: cargo('Palpiteiro'), rei: cargo('Rei da Rodada'),
    };
    const campos = {};
    if (ids.rodada)
        campos.canal_palpites_id = ids.rodada;
    if (ids.resultados)
        campos.canal_resultados_id = ids.resultados;
    if (ids.palpiteiro)
        campos.cargo_palpites_id = ids.palpiteiro;
    if (Object.keys(campos).length) {
        configService_1.configService.update(alvo, campos);
        feito.push('canais da rodada e cargo Palpiteiro');
    }
    const C = require("../../services/comunidade");
    if (ids.anuncios) {
        C.setConfig(alvo, { canal_resumo_id: ids.anuncios });
        feito.push('anúncios em rei-e-rankings');
    }
    const X = require("../../services/extras");
    const extras = {};
    if (ids.alertas)
        extras.canal_equipe_id = ids.alertas;
    if (ids.backup)
        extras.canal_backup_id = ids.backup;
    if (ids.aoVivo)
        extras.canal_ao_vivo_id = ids.aoVivo;
    if (Object.keys(extras).length) {
        X.setCfg(extras);
        feito.push('alertas, backup e gols ao vivo');
    }
    if (ids.rei) {
        require("../../services/visuais").opcao('rei_cargo_id', ids.rei);
        feito.push('cargo Rei da Rodada');
    }
    if (ids.central) {
        try {
            const ch = await client.channels.fetch(ids.central);
            const recentes = await ch.messages.fetch({ limit: 30 }).catch(() => null);
            const ja = recentes && [...recentes.values()].some((m) => m.author?.id === client.user.id && m.embeds?.[0]?.title?.includes('Central do Palpito'));
            if (!ja) {
                await ch.send(require("../painel/module")._interno.mensagemPainel());
                feito.push('Central publicada');
            }
        }
        catch (e) {
            logger_1.log.warn('Configuração inicial: não publiquei a Central:', e?.message ?? e);
        }
    }
    L.definir('oficial_inicial_feito', new Date().toISOString());
    await require("../../events/ready").sincronizarComandos(client, true).catch(() => null);
    if (ids.rodada) {
        const r = rodadaService_1.rodadaService.getRodadaAberta(alvo);
        if (r)
            await (0, publicarRodada_1.garantirEmbedRodadaPublicado)(client, r, rodadaService_1.rodadaService.getPartidasRodada(r.id), configService_1.configService.getOrCreate(alvo), ids.rodada).then(() => feito.push(`${r.numero_rodada}ª rodada publicada`)).catch((e) => logger_1.log.warn('Configuração inicial: rodada:', e?.message ?? e));
    }
    logger_1.log.success(`[palpito] Servidor oficial configurado (${guild.name}): ${feito.join(', ')}`);
    return { guild: guild.name, feito, ids };
}

/** Primeiro canal onde o bot pode escrever: o de sistema ou o primeiro de texto com permissão. */
async function canalDeBoasVindas(guild) {
    const pode = (c) => c?.isSendable?.() && c.permissionsFor?.(guild.members.me)?.has([discord_js_1.PermissionFlagsBits.SendMessages, discord_js_1.PermissionFlagsBits.EmbedLinks]);
    if (pode(guild.systemChannel))
        return guild.systemChannel;
    const canais = await guild.channels.fetch().catch(() => null);
    return canais ? [...canais.values()].filter((c) => c?.type === discord_js_1.ChannelType.GuildText).sort((a, b) => a.rawPosition - b.rawPosition).find(pode) ?? null : null;
}
async function rotinaPublicar(client) {
    if ((0, maintenanceMode_1.isMaintenanceActive)())
        return;
    const r = rodadaService_1.rodadaService.getRodadaAberta(L.ligaId());
    if (r)
        await (0, publicarRodada_1.publicarNosServidores)(client, r);
}

exports.servidoresModule = {
    id: 'servidores',
    label: 'Servidores da liga',
    commands: [servidorCommand, parceirosCommand, donoCommand],
    handleInteraction: async (i) => {
        if (!('customId' in i) || typeof i.customId !== 'string' || !i.customId.startsWith('dono:'))
            return false;
        await lidarDono(i);
        return true;
    },
    onReady: async (client) => {
        L.db();
        const vistos = new Set();
        for (const g of client.guilds.cache.values()) {
            L.registrarServidor(g);
            vistos.add(g.id);
        }
        for (const s of L.servidoresAtivos())
            if (!vistos.has(s.guild_id))
                L.sairServidor(s.guild_id);
        try {
            await configurarOficialInicial(client);
        }
        catch (e) {
            logger_1.log.error('[palpito] Configuração inicial do servidor oficial falhou:', e);
        }
        // Atualiza o texto da rodada aberta publicado por versões anteriores (ex.: CHZ fora do servidor do CHZ).
        try {
            const r = rodadaService_1.rodadaService.getRodadaAberta(L.ligaId());
            const n = await (0, publicarRodada_1.atualizarTextoRodada)(client, r);
            if (n)
                logger_1.log.info(`[palpito] Texto da rodada aberta atualizado em ${n} mensagem(ns).`);
        }
        catch (e) {
            logger_1.log.warn('[palpito] Não atualizei o texto da rodada:', e?.message ?? e);
        }
        client.on(discord_js_1.Events.GuildCreate, async (guild) => {
            try {
                const novo = !L.db().prepare(`SELECT 1 FROM servidores WHERE guild_id = ?`).get(guild.id);
                L.registrarServidor(guild);
                logger_1.log.info(`[palpito] Entrei no servidor ${guild.name} (${guild.id}, ${guild.memberCount} membros)`);
                if (novo) {
                    const ch = await canalDeBoasVindas(guild);
                    await ch?.send({ embeds: [passoAPasso(guild)] }).catch(() => null);
                }
            }
            catch (e) {
                logger_1.log.warn('GuildCreate:', e?.message ?? e);
            }
        });
        client.on(discord_js_1.Events.GuildDelete, (guild) => {
            L.sairServidor(guild.id);
            logger_1.log.info(`[palpito] Saí do servidor ${guild.name ?? guild.id}`);
        });
    },
    registerJobs: (client) => {
        node_cron_1.default.schedule('2,17,32,47 * * * *', async () => {
            try {
                await rotinaPublicar(client);
            }
            catch (e) {
                logger_1.log.error('[servidores] publicar rodada nos servidores falhou:', e);
            }
        }, { timezone: 'America/Sao_Paulo' });
    },
};
exports._interno = { embedServidor, passoAPasso, rotinaPublicar, telaDono, telaConfirmarOficial, lidarDono, configurarOficialInicial };
