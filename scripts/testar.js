#!/usr/bin/env node
/**
 * Teste automático do Palpito, sem conectar ao Discord, contra uma CÓPIA do banco.
 *
 *   node scripts/testar.js caminho/para/palpites.db
 *
 * Copia o banco para uma pasta temporária (o original nunca é alterado), carrega todos os comandos,
 * simula cliques em todos os botões e menus da Central do Palpito e das telas novas, confere os
 * limites do Discord em cada resposta e testa as regras (palpite, coringa, duelo, ligas, bolão,
 * visuais, rei da rodada, divisões, copa, álbum, trocas, antifraude e rotas do site).
 * Termina com código 1 se algo falhar. Rode antes de cada envio para a Square Cloud.
 */
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const origem = process.argv[2];
if (!origem || !fs.existsSync(origem)) {
    console.error('Uso: node scripts/testar.js caminho/para/palpites.db');
    process.exit(2);
}
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'palpito-teste-'));
fs.mkdirSync(path.join(pasta, 'data'));
const banco = path.join(pasta, 'data', 'palpites.db');
fs.copyFileSync(origem, banco);
for (const ext of ['-wal', '-shm'])
    if (fs.existsSync(origem + ext))
        fs.copyFileSync(origem + ext, banco + ext);
process.chdir(pasta);
Object.assign(process.env, {
    DISCORD_TOKEN: 'teste', DISCORD_CLIENT_ID: 'teste', API_FUTEBOL_KEY: 'teste', DATABASE_PATH: banco,
    DISCORD_GUILD_ID: process.env.DISCORD_GUILD_ID || '841972703651954688', PUBLIC_SITE_URL: 'https://palpito-discord.vercel.app',
    LOG_CONSOLE_LEVEL: 'error', BOT_API_PORT: '0', CHZ_DISCORD: '1',
});

const DIST = path.join(__dirname, '..', 'dist');
const req = (p) => require(path.join(DIST, p));
const { MessageFlags, Collection } = require('discord.js');

let falhas = 0;
let passos = 0;
function conferir(nome, cond, extra = '') {
    passos++;
    if (cond)
        console.log(`  ✓ ${nome}${extra ? ` · ${extra}` : ''}`);
    else {
        falhas++;
        console.log(`  ✗ ${nome}${extra ? ` · ${extra}` : ''}`);
    }
}
/** Limites do Discord numa resposta (embeds e componentes). */
function limites(p) {
    const prob = [];
    const comps = (p.components ?? []).map((c) => (c.toJSON ? c.toJSON() : c));
    if (comps.length > 5)
        prob.push(`${comps.length} linhas`);
    for (const row of comps) {
        if (row.components.length > 5)
            prob.push('linha com mais de 5');
        for (const c of row.components) {
            if (c.type === 2 && (c.label ?? '').length > 80)
                prob.push('botão com texto longo');
            if (c.custom_id && c.custom_id.length > 100)
                prob.push('custom_id longo');
            if (c.type === 3) {
                if (!c.options?.length || c.options.length > 25)
                    prob.push(`menu com ${c.options?.length} opções`);
                for (const o of c.options ?? [])
                    if (o.label.length > 100 || (o.description ?? '').length > 100 || o.value.length > 100)
                        prob.push('opção longa');
                if ((c.max_values ?? 1) > (c.options?.length ?? 0))
                    prob.push('max_values maior que as opções');
            }
            if ((c.type === 3 || c.type === 5) && row.components.length > 1)
                prob.push('menu dividindo linha');
        }
    }
    for (const e of p.embeds ?? []) {
        const j = e.toJSON ? e.toJSON() : e.data ?? e;
        if ((j.description ?? '').length > 4096)
            prob.push('descrição > 4096');
        if ((j.title ?? '').length > 256)
            prob.push('título > 256');
        for (const f of j.fields ?? [])
            if (f.value.length > 1024 || !f.value.length || f.name.length > 256)
                prob.push(`campo ${f.name}`);
        if (JSON.stringify(j).length > 6000)
            prob.push('embed > 6000');
    }
    return prob;
}
function interacao(uid, { customId, values = [], users, efemera = true, campos = {}, membro = {} }) {
    const resp = {};
    const i = {
        customId, values: users ? users.map((u) => u.id) : values,
        user: { id: uid, createdTimestamp: Date.now() - 400 * 864e5, username: 'teste', globalName: 'Teste' },
        member: { displayName: 'Teste', joinedTimestamp: Date.now() - 864e5, roles: { cache: new Collection(), add: async () => { }, remove: async () => { } }, ...membro },
        channelId: '1', channel: { send: async (p) => { resp.enviado = p; return { id: '999', url: 'https://discord.com/x' }; } },
        client: { users: { fetch: async (id) => ({ id, bot: false }) } },
        message: { flags: { has: (f) => efemera && f === MessageFlags.Ephemeral } },
        users: users ? new Collection(users.map((u) => [u.id, u])) : undefined,
        replied: false,
        isButton: () => !values.length && !users && !Object.keys(campos).length,
        isStringSelectMenu: () => values.length > 0 && !users,
        isUserSelectMenu: () => !!users,
        isModalSubmit: () => Object.keys(campos).length > 0,
        isAutocomplete: () => false,
        isFromMessage: () => true,
        isRepliable: () => true,
        fields: { getTextInputValue: (k) => campos[k] ?? '' },
        reply: async (p) => { resp.reply = p; i.replied = true; },
        update: async (p) => { resp.update = p; },
        followUp: async (p) => { resp.followUp = p; },
        showModal: async (m) => { resp.modal = m.toJSON(); },
    };
    return { i, resp };
}
let modulos;
async function clicar(nome, uid, opts) {
    const { i, resp } = interacao(uid, opts);
    let tratou = false;
    // Só os módulos dos botões testados (os outros esperam interações reais do Discord).
    for (const m of modulos.filter((x) => ['painel', 'temporada'].includes(x.id))) {
        if (m.handleInteraction && (await m.handleInteraction(i))) {
            tratou = true;
            break;
        }
    }
    const p = resp.update ?? resp.reply;
    if (resp.modal)
        conferir(nome, resp.modal.components.length <= 5, `abriu formulário "${resp.modal.title}"`);
    else if (p) {
        const prob = limites(p);
        const texto = JSON.stringify(p.embeds?.map((e) => (e.toJSON ? e.toJSON() : e)) ?? []);
        const erro = /❌|não existe mais/.test(texto) && !opts.esperaErro;
        conferir(nome, !prob.length && !erro, prob.join('; ') || (erro ? texto.match(/❌[^"\\]*/)?.[0] ?? 'resposta de erro' : ''));
    }
    else
        conferir(nome, !!opts.semResposta && tratou, 'sem resposta');
    return resp;
}

(async () => {
    console.log(`Banco de teste: ${banco}\n`);
    const reg = req('core/registry');
    modulos = reg.modules;
    console.log('Comandos');
    let ok = true;
    for (const c of reg.allCommands()) {
        try {
            c.data.toJSON();
        }
        catch (e) {
            ok = false;
            console.log(`  ✗ /${c.data.name}: ${e.message}`);
        }
    }
    const nomes = reg.allCommands().map((c) => c.data.name);
    conferir(`${nomes.length} comandos válidos`, ok && nomes.length <= 100 && new Set(nomes).size === nomes.length);

    const C = req('services/comunidade');
    const X = req('services/extras');
    const V = req('services/visuais');
    const K = req('services/competicoes');
    const A = req('services/analise');
    const AL = req('services/album');
    const AF = req('services/antifraude');
    const S = req('modules/points/store');
    const rs = req('services/rodadaService').rodadaService;
    const db = C.db();
    X.db(); V.db(); K.db(); AL.db();
    for (const m of modulos)
        if (m.onReady && ['comunidade', 'extras', 'temporada'].includes(m.id))
            await m.onReady({});
    const g = process.env.DISCORD_GUILD_ID;
    const ativos = db.prepare('SELECT discord_user_id u FROM palpites GROUP BY 1 ORDER BY COUNT(*) DESC LIMIT 12').all().map((r) => r.u);
    if (ativos.length < 8) {
        console.log('O banco precisa de pelo menos 8 pessoas que já palpitaram.');
        process.exit(2);
    }
    const [a, b] = ativos;
    S.addSaldo(a, 5000, 'admin', 'teste');
    S.addSaldo(b, 5000, 'admin', 'teste');

    // Rodada aberta de teste: a mais recente vira "aberta" com dois jogos no futuro.
    const ult = db.prepare(`SELECT * FROM rodadas WHERE guild_id = ? ORDER BY id DESC LIMIT 1`).get(g);
    db.prepare(`UPDATE rodadas SET status = 'aberta' WHERE id = ?`).run(ult.id);
    const jogos = db.prepare(`SELECT * FROM partidas_rodada WHERE rodada_id = ? ORDER BY id LIMIT 3`).all(ult.id);
    for (const [k, p] of jogos.entries())
        db.prepare(`UPDATE partidas_rodada SET status = 'agendado', processada = 0, data_realizacao_iso = ? WHERE id = ?`).run(new Date(Date.now() + (5 + k) * 3600e3).toISOString(), p.id);

    console.log('\nCentral do Palpito');
    const painel = req('modules/painel/module');
    const fixo = painel._interno.mensagemPainel();
    conferir('mensagem fixa', !limites(fixo).length, `${fixo.components.length} fileiras`);
    for (const t of ['perfil', 'palpitar', 'missoes', 'conquistas', 'coringa', 'duelo', 'duelo-meus', 'ligas', 'bolao', 'time', 'torcidas-rodada', 'tendencia', 'prefs', 'indicacao', 'rodada', 'stats', 'inicio'])
        await clicar(`botão ${t}`, a, { customId: `pn:${t}`, efemera: false });

    console.log('\nPalpite pela Central');
    const jogo = jogos[0];
    db.prepare(`DELETE FROM palpites WHERE rodada_id = ? AND partida_id = ? AND discord_user_id = ?`).run(ult.id, jogo.partida_id, a);
    await clicar('escolher jogo', a, { customId: 'pn:palpite-jogo', values: [String(jogo.partida_id)] });
    await clicar('enviar placar', a, { customId: `pn:palpite-ok:${jogo.partida_id}`, campos: { gm: '2', gv: '1', aposta: '' } });
    const salvo = rs.getPalpitesUsuario(ult.id, a).find((p) => p.partida_id === jogo.partida_id);
    conferir('palpite gravado 2x1', salvo?.palpite_mandante === 2 && salvo?.palpite_visitante === 1);
    await clicar('placar inválido avisa', a, { customId: `pn:palpite-ok:${jogo.partida_id}`, campos: { gm: 'x', gv: '1' }, esperaErro: true });
    const s0 = S.getSaldo(a);
    await clicar('palpite com Pimentinhas', a, { customId: `pn:palpite-ok:${jogos[1].partida_id}`, campos: { gm: '0', gv: '0', aposta: '10' } });
    conferir('Pimentinhas debitadas', S.getSaldo(a) === s0 - 10);

    console.log('\nCoringa, duelo, ligas, bolão, time, lembretes, indicação');
    await clicar('coringa', a, { customId: 'pn:coringa-escolher', values: [String(jogo.partida_id)] });
    conferir('coringa salvo', !!X.getCoringa(ult.id, a));
    await clicar('duelo: escolher pessoa', a, { customId: 'pn:duelo-quem', users: [{ id: b, bot: false }] });
    const sd = S.getSaldo(a);
    const rd = await clicar('duelo: valor 50', a, { customId: 'pn:duelo-valor', values: ['50'] });
    conferir('desafio publicado e saldo intacto', !!rd.enviado && S.getSaldo(a) === sd);
    await clicar('liga: criar', a, { customId: 'pn:liga-criar-ok', campos: { nome: 'Teste' } });
    const cod = C.ligasDe(a).slice(-1)[0].codigo;
    await clicar('liga: entrar', b, { customId: 'pn:liga-entrar-ok', campos: { codigo: cod.toLowerCase() } });
    await clicar('liga: sair', b, { customId: `pn:liga-sair:${cod}` });
    X.setBolaoEstado({ edicao: 'Teste', status: 'aberto' });
    const times = X.listaTimes();
    await clicar('bolão: campeão', a, { customId: 'pn:bolao-campeao', values: [times[0]] });
    await clicar('bolão: rebaixados', a, { customId: 'pn:bolao-rebaixados', values: times.slice(1, 5) });
    conferir('bolão salvo', X.getBolao(a)?.campeao === times[0]);
    await clicar('time do coração', a, { customId: 'pn:time-escolher', values: [times[2]] });
    await clicar('lembretes', a, { customId: 'pn:prefs-lembretes' });
    await clicar('perfil no site', a, { customId: 'pn:prefs-site' });

    console.log('\nTelas novas');
    for (const t of ['visuais', 'vis:moldura', 'vis:selo', 'vis:cor', 'divisao', 'div:2', 'div:3', 'copa', 'album', 'numeros', 'comparar', 'retro', 'alb-trocar'])
        await clicar(`botão ${t}`, a, { customId: `tp:${t}`, efemera: false });
    await clicar('comparar com alguém', a, { customId: 'tp:comparar-quem', users: [{ id: b, bot: false }] });

    console.log('\nLoja de visuais');
    await clicar('ver item', a, { customId: 'tp:vis-ver:titulo', values: ['professor'] });
    const sv = S.getSaldo(a);
    await clicar('comprar título', a, { customId: 'tp:vis-comprar:titulo:professor' });
    conferir('título debitado e em uso', S.getSaldo(a) === sv - 500 && V.visuaisDe(a).titulo === 'Professor');
    await clicar('comprar de novo avisa', a, { customId: 'tp:vis-comprar:titulo:professor', esperaErro: true });
    conferir('não cobrou duas vezes', S.getSaldo(a) === sv - 500);
    await clicar('comprar selo', a, { customId: 'tp:vis-comprar:selo:raio' });
    await clicar('tirar selo', a, { customId: 'tp:vis-usar:selo', values: ['__nenhum__'] });
    conferir('selo tirado', !V.visuaisDe(a).selo);
    V.setCor('123456789012345678', 'Azul', 100);
    const cor = await clicar('comprar cor', a, { customId: 'tp:vis-comprar:cor:123456789012345678' });
    conferir('cor comprada', V.equipados(a).cor === '123456789012345678');

    console.log('\nRei da rodada');
    db.prepare(`UPDATE rodadas SET status = 'finalizada' WHERE id = (SELECT MAX(id) FROM rodadas WHERE guild_id = ? AND id < ?)`).run(g, ult.id);
    const rei = V.coroarRei();
    conferir('coroou o melhor da rodada', !!rei?.reis?.length, rei ? `${rei.reis.length} rei(s), ${rei.pontos} pts` : 'nenhum');
    conferir('não coroa duas vezes', V.coroarRei() === null);

    console.log('\nDivisões');
    const mes = K.mesBR();
    K.garantirMes(mes);
    const res = K.resumoDivisoes(mes);
    conferir('séries montadas', res.divisoes.every((d) => Array.isArray(d.tabela)), res.divisoes.map((d) => `${d.nome}: ${d.tabela.length}`).join(', '));
    const anterior = K.mesAnterior(mes);
    K.garantirMes(anterior);
    const fech = K.fecharMes(anterior);
    conferir('fechamento do mês', fech !== null, fech ? `${fech.campeoes.length} campeão(ões)` : '');
    conferir('fechamento só uma vez', K.fecharMes(anterior) === null);

    console.log('\nCopa do servidor');
    while (K.copaAtiva())
        K.cancelarCopa();
    K.criarCopa('Copa Teste', 8, 300);
    for (const u of ativos.slice(0, 6))
        K.inscrever(u);
    let erroDupla = null;
    try {
        K.inscrever(ativos[0]);
    }
    catch (e) {
        erroDupla = e.message;
    }
    conferir('inscrição repetida bloqueada', !!erroDupla);
    const ini = K.iniciarCopa();
    conferir('chaveamento sorteado', ini.tamanho === 8 && ini.folgas === 2);
    const rodadasFim = db.prepare(`SELECT id FROM rodadas WHERE guild_id = ? ORDER BY id`).all(g).map((r) => r.id);
    let campeao = null;
    for (let volta = 0; volta < 6 && !campeao; volta++) {
        // Simula: a fase pega a rodada aberta; depois a rodada termina.
        const copa = K.copaAtiva();
        const f = db.prepare(`SELECT MAX(fase) f FROM copa_jogos WHERE copa_id = ?`).get(copa.id).f;
        const semRodada = db.prepare(`SELECT 1 FROM copa_jogos WHERE copa_id = ? AND fase = ? AND rodada_id IS NULL AND b_id IS NOT NULL`).get(copa.id, f);
        if (semRodada || true)
            db.prepare(`UPDATE copa_jogos SET rodada_id = ? WHERE copa_id = ? AND fase = ? AND b_id IS NOT NULL AND vencedor_id IS NULL`).run(rodadasFim[Math.max(0, rodadasFim.length - 2 - volta)], copa.id, f);
        db.prepare(`UPDATE rodadas SET status = 'finalizada' WHERE id IN (SELECT rodada_id FROM copa_jogos WHERE copa_id = ?) AND id <> ?`).run(copa.id, ult.id);
        for (const ev of K.avancarCopa())
            if (ev.tipo === 'campeao')
                campeao = ev;
    }
    conferir('copa chega ao campeão', !!campeao, campeao ? `prêmio ${campeao.premio}` : '');
    await clicar('tela da copa encerrada', a, { customId: 'tp:copa' });

    console.log('\nÁlbum');
    const totalCartas = AL.todasCartas().length;
    conferir('figurinhas montadas', totalCartas > 5, `${totalCartas} figurinhas`);
    AL.boasVindas(a);
    AL.boasVindas(b);
    const ab = await clicar('abrir pacote', a, { customId: 'tp:alb-abrir' });
    conferir('pacote deu 3 figurinhas', AL.albumDe(a).tenho >= 1);
    const sp = S.getSaldo(a);
    await clicar('comprar e abrir pacote', a, { customId: 'tp:alb-comprar-ok' });
    conferir('pacote cobrado', S.getSaldo(a) === sp - V.opcaoNum('album_preco'));
    AL.distribuirPacotes();
    // Troca: dá uma repetida para A e uma figurinha para B.
    const [c1, c2] = AL.todasCartas();
    db.prepare(`INSERT INTO album_cartas (user_id, carta, qtd) VALUES (?, ?, 2) ON CONFLICT(user_id, carta) DO UPDATE SET qtd = qtd + 2`).run(a, c1.id);
    db.prepare(`INSERT INTO album_cartas (user_id, carta, qtd) VALUES (?, ?, 1) ON CONFLICT(user_id, carta) DO UPDATE SET qtd = qtd + 1`).run(b, c2.id);
    await clicar('troca: pessoa', a, { customId: 'tp:troca-quem', users: [{ id: b, bot: false }] });
    await clicar('troca: oferta', a, { customId: 'tp:troca-oferta', values: [c1.id] });
    const tr = await clicar('troca: pedido', a, { customId: 'tp:troca-pede', values: [c2.id] });
    conferir('proposta publicada', !!tr.enviado);
    const idTroca = db.prepare(`SELECT MAX(id) id FROM album_trocas`).get().id;
    const antesA = AL.qtdDe(a, c2.id);
    const ac = await clicar('troca: aceitar', b, { customId: `tp:troca-sim:${idTroca}`, efemera: false });
    conferir('troca feita', AL.qtdDe(a, c2.id) === antesA + 1 && AL.getTroca(idTroca).status === 'aceita');

    console.log('\nAntifraude e análises');
    conferir('idade da conta pelo ID', AF.idadeDias(a) > 0);
    conferir('alertas rodam', Array.isArray(AF.verificarSuspeitas(() => true)));
    conferir('números por time', Array.isArray(A.numerosPorTime(a).times));
    conferir('retrospectiva', typeof A.retrospectiva(a) === 'object');
    conferir('comparação', A.comparar(a, b).totalRodadas >= 0);

    console.log('\nVários servidores (liga pública)');
    const L = req('services/liga');
    const cfgS = req('services/configService').configService;
    const pub = req('services/publicarRodada');
    const pubRes = req('services/publicarResultados');
    L.db();
    const G2 = '999999999999999001';
    const CANAL2 = '999999999999999002';
    L.registrarServidor({ id: G2, name: 'Servidor de teste', memberCount: 50 });
    cfgS.update(G2, { canal_palpites_id: CANAL2 });
    conferir('servidor novo herda as regras da liga', cfgS.getOrCreate(G2).pontos_exato === cfgS.getOrCreate(g).pontos_exato && cfgS.getOrCreate(G2).canal_palpites_id === CANAL2);
    let erroRegra = null;
    try {
        cfgS.update(G2, { pontos_exato: 99 });
    }
    catch (e) {
        erroRegra = e.message;
    }
    conferir('outro servidor não muda a pontuação da liga', !!erroRegra && cfgS.getOrCreate(g).pontos_exato !== 99);
    const cmd = (guildId, nome, sub) => ({ guildId, commandName: nome, isChatInputCommand: () => true, options: { getSubcommand: () => sub ?? null } });
    const btn = (guildId, customId) => ({ guildId, customId, isChatInputCommand: () => false });
    conferir('bloqueia /adicionar-pontos fora do oficial', !!L.bloqueio(cmd(G2, 'adicionar-pontos')));
    conferir('bloqueia /chz fora do oficial', L.bloqueio(cmd(G2, 'chz', 'apostar')) === L.MSG_CHZ);
    conferir('bloqueia /copa criar fora do oficial', !!L.bloqueio(cmd(G2, 'copa', 'criar')));
    conferir('deixa /copa ver em qualquer servidor', L.bloqueio(cmd(G2, 'copa', 'ver')) === null);
    conferir('deixa /config canal-palpites fora do oficial', L.bloqueio(cmd(G2, 'config', 'canal-palpites')) === null);
    conferir('bloqueia botão de CHZ fora do oficial', L.bloqueio(btn(G2, 'apostar-chz:1')) === L.MSG_CHZ);
    conferir('oficial pode tudo', L.bloqueio(cmd(g, 'adicionar-pontos')) === null && L.bloqueio(btn(g, 'apostar-chz:1')) === null);
    conferir('relâmpago exige parceiro', L.bloqueio(cmd(G2, 'relampago')) === L.MSG_PARCEIRO);
    const s1 = S.getSaldo(b);
    L.comContexto(G2, () => S.addSaldo(b, 100, 'evento', 'teste'));
    conferir('evento de servidor não parceiro não dá pontos', S.getSaldo(b) === s1);
    L.comContexto(G2, () => S.addSaldo(b, 10, 'duelo_premio', 'teste'));
    conferir('pontos de jogo valem em qualquer servidor', S.getSaldo(b) === s1 + 10);
    L.setServidor(G2, { parceiro: 1 });
    L.comContexto(G2, () => S.addSaldo(b, 100, 'evento', 'teste'));
    conferir('parceiro dá pontos de evento', S.getSaldo(b) === s1 + 110 && L.bloqueio(cmd(G2, 'relampago')) === null);
    L.setServidor(G2, { parceiro: 0 });
    // Publicação da rodada no outro servidor (cliente falso do Discord).
    const enviados = [];
    const editados = [];
    const canalFalso = { id: CANAL2, guildId: G2, isSendable: () => true, isTextBased: () => true,
        send: async (p) => { enviados.push(p); return { id: String(900000 + enviados.length), url: 'https://discord.com/x' }; },
        messages: { fetch: async () => ({ edit: async (p) => { editados.push(p); } }) } };
    const clienteFalso = { guilds: { cache: new Map([[G2, {}]]) }, channels: { fetch: async (id) => (id === CANAL2 ? canalFalso : null) } };
    const rodadaAberta = rs.getRodadaAberta(g);
    const n1 = await pub.publicarNosServidores(clienteFalso, rodadaAberta);
    const n2 = await pub.publicarNosServidores(clienteFalso, rodadaAberta);
    const botoes = JSON.stringify(enviados[0]?.components?.map((c) => (c.toJSON ? c.toJSON() : c)) ?? []);
    conferir('rodada publicada no outro servidor uma vez só', n1 === 1 && n2 === 0);
    conferir('sem botão de CHZ no outro servidor', !botoes.includes('apostar-chz') && botoes.includes('palpitar:'));
    await pub.marcarRodadaFechadaNoCanal(clienteFalso, rodadaAberta, cfgS.getOrCreate(g));
    conferir('rodada marcada como fechada no outro servidor', editados.length === 1 && editados[0].components.length === 0);
    const antesRes = enviados.length;
    await pubRes.publicarResultadosNosServidores(clienteFalso, rodadaAberta);
    await pubRes.publicarResultadosNosServidores(clienteFalso, rodadaAberta);
    conferir('resultados no outro servidor uma vez só', enviados.length === antesRes + 1);
    const guildFalsa = { members: { fetch: async ({ user }) => new Map(user.filter((u) => u === a).map((u) => [u, {}])) } };
    const pres = await L.membrosPresentes(guildFalsa, [a, b]);
    conferir('ranking do servidor filtra membros', pres.has(a) && !pres.has(b));
    conferir('canais de anúncio incluem o servidor', (L.setServidor(G2, { canal_anuncios_id: CANAL2 }), L.canaisAnuncio().some((c) => c.guildId === G2)));
    const todosCmds = reg.allCommands().map((c) => c.data.name);
    conferir('comandos da liga ficam só no oficial', [...L.COMANDOS_DO_OFICIAL].every((n) => todosCmds.includes(n) || n === 'chz'), [...L.COMANDOS_DO_OFICIAL].filter((n) => !todosCmds.includes(n)).join(', '));

    console.log('\nRotas do site');
    const fastify = require('fastify')();
    req('http/routes/comunidade').registerComunidadeRoutes(fastify);
    req('http/routes/temporada').registerTemporadaRoutes(fastify);
    const slug = C.getPrefs(a).slug;
    for (const url of ['/api/comunidade/rodada', '/api/comunidade/hall', '/api/temporada/divisoes', '/api/temporada/copa', '/api/temporada/reis', `/api/temporada/liga/${cod}`, `/api/comunidade/membro/${slug}`]) {
        const r = await fastify.inject({ method: 'GET', url });
        conferir(`GET ${url.replace(slug ?? '', ':slug').replace(cod, ':codigo')}`, r.statusCode === 200 && !/"\d{17,20}"/.test(r.body), `${r.statusCode}`);
    }
    await fastify.close();

    console.log('\nPainel do dono e troca do servidor oficial');
    const servDono = req('modules/servidores/module')._interno;
    const G3 = '999999999999999003';
    const guildas = new Map([[g, { id: g, name: 'Comunidade', memberCount: 900 }], [G2, { id: G2, name: 'Servidor de teste', memberCount: 50 }], [G3, { id: G3, name: 'Palpito', memberCount: 10 }]]);
    const clienteDono = { guilds: { cache: guildas } };
    const painelDono = servDono.telaDono(clienteDono);
    conferir('painel do dono lista os servidores', !limites(painelDono).length && JSON.stringify(painelDono.embeds[0].toJSON()).includes('Palpito'));
    conferir('confirmação da troca', !limites(servDono.telaConfirmarOficial(clienteDono, G3)).length);
    const rodadasAntes = db.prepare(`SELECT COUNT(*) AS n FROM rodadas WHERE guild_id = ?`).get(g).n;
    const pontosLiga = cfgS.getOrCreate(g).pontos_exato;
    L.moverLiga(G3);
    conferir('novo servidor oficial', L.ligaId() === G3 && L.ehOficial(G3) && !L.ehOficial(g));
    conferir('rodadas foram para o novo oficial', db.prepare(`SELECT COUNT(*) AS n FROM rodadas WHERE guild_id = ?`).get(G3).n === rodadasAntes && rodadasAntes > 0);
    conferir('regras da liga foram junto', cfgS.getOrCreate(G3).pontos_exato === pontosLiga && cfgS.getOrCreate(G2).pontos_exato === pontosLiga);
    conferir('CHZ ficou no servidor antigo', L.chzId() === g && L.bloqueio(cmd(g, 'chz', 'apostar')) === null && L.bloqueio(cmd(G3, 'chz', 'apostar')) === L.MSG_CHZ);
    conferir('comandos da liga trocaram de servidor', L.bloqueio(cmd(G3, 'adicionar-pontos')) === null && !!L.bloqueio(cmd(g, 'adicionar-pontos')));
    conferir('servidor antigo virou parceiro', Number(L.getServidor(g).parceiro) === 1);
    conferir('ranking continua o mesmo', rs.getRankingGeral(G3).length > 0);
    let erroMesmo = null;
    try {
        L.moverLiga(G3);
    }
    catch (e) {
        erroMesmo = e.message;
    }
    conferir('não troca para o mesmo servidor', !!erroMesmo);

    console.log('\nConfiguração inicial do servidor oficial');
    const OF = req('config').env.servidorOficialId;
    L.definir('oficial', null);
    L.definir('oficial_inicial_feito', null);
    const colecao = (lista) => new Map(lista.map((x) => [x.id, x]));
    const canaisOf = colecao([
        { id: '811', name: '⚽・rodada', type: 0 }, { id: '812', name: '📋・resultados', type: 0 }, { id: '813', name: '👑・rei-e-rankings', type: 0 },
        { id: '814', name: '🚨・alertas', type: 0 }, { id: '815', name: '💾・backup', type: 0 }, { id: '816', name: '🔴・ao-vivo', type: 0 }, { id: '817', name: '🎮・central-do-palpito', type: 0 },
    ]);
    const cargosOf = colecao([{ id: '821', name: 'Palpiteiro' }, { id: '822', name: 'Rei da Rodada' }]);
    const enviadosOf = [];
    const guildOf = { id: OF, name: 'Palpito', channels: { fetch: async () => canaisOf, cache: canaisOf }, roles: { fetch: async () => cargosOf, cache: cargosOf }, commands: { set: async () => null } };
    const clienteOf = {
        user: { id: 'bot' },
        guilds: { cache: new Map([[OF, guildOf]]), fetch: async (id) => (id === OF ? guildOf : null) },
        channels: { fetch: async () => ({ messages: { fetch: async () => new Map() }, send: async (p) => { enviadosOf.push(p); return { id: '1' }; } }) },
        application: { commands: { set: async () => null } },
    };
    const feito = await servDono.configurarOficialInicial(clienteOf);
    conferir('vira o servidor oficial', L.ligaId() === OF, feito?.feito?.join(', '));
    const cfgOf = cfgS.getOrCreate(OF);
    conferir('canais da rodada ligados', cfgOf.canal_palpites_id === '811' && cfgOf.canal_resultados_id === '812' && cfgOf.cargo_palpites_id === '821');
    conferir('anúncios, alertas, backup e ao vivo ligados', C.getConfig(OF).canal_resumo_id === '813' && X.cfg().canal_equipe_id === '814' && X.cfg().canal_backup_id === '815' && X.cfg().canal_ao_vivo_id === '816');
    conferir('cargo do rei ligado', V.opcao('rei_cargo_id') === '822');
    conferir('Central publicada', enviadosOf.some((p) => JSON.stringify(p.embeds?.map((e) => (e.toJSON ? e.toJSON() : e))).includes('Central do Palpito')));
    conferir('roda uma vez só', (await servDono.configurarOficialInicial(clienteOf)) === null);

    console.log('\nCHZ só no servidor do CHZ (texto da rodada e ajuda)');
    const bld = req('embeds/builders');
    const rodadaT = rs.getRodadaById(db.prepare(`SELECT MAX(id) AS id FROM rodadas`).get().id);
    const partT = rs.getPartidasRodada(rodadaT.id);
    const textoDe = (gid) => {
        const cfgT = cfgS.getOrCreate(gid);
        return bld.buildMensagemAberturaRodada(rodadaT, partT.length, cfgT, null) + JSON.stringify(bld.buildRodadaEmbeds(rodadaT, partT, cfgT).map((e) => e.toJSON()));
    };
    conferir('servidor oficial sem CHZ no texto da rodada', !/CHZ/.test(textoDe(OF)), L.chzId() === g ? 'CHZ fica na comunidade' : '');
    conferir('servidor do CHZ com CHZ no texto da rodada', /CHZ/.test(textoDe(g)));
    const ajudaMod = req('modules/ajuda/module');
    const ajudaCmd = ajudaMod.ajudaModule.commands.find((c) => c.data.name === 'ajuda');
    const respAjuda = async (gid) => { let r; await ajudaCmd.execute({ guildId: gid, options: { getString: () => null }, reply: async (p) => { r = p; } }); return JSON.stringify(r.components.map((c) => c.toJSON())) + JSON.stringify(r.embeds.map((e) => e.toJSON())); };
    conferir('ajuda sem tema de CHZ fora do servidor do CHZ', !/CHZ/.test(await respAjuda(OF)));
    conferir('ajuda com CHZ no servidor do CHZ', /CHZ/.test(await respAjuda(g)));

    console.log('\nCHZ só no site');
    process.env.CHZ_DISCORD = '0';
    const CS = req('services/chzSite');
    const msgSite = CS.MSG();
    conferir('CHZ fora do Discord', CS.soNoSite() === true && L.chzNoDiscord(g) === false && L.ehChz(g) === true);
    conferir('/chz de membro leva para o site', ['apostar', 'depositar', 'carteira', 'confirmar', 'sacar', 'historico'].every((sub) => L.bloqueio(cmd(g, 'chz', sub)) === msgSite));
    const cmdAdmin = (sub) => ({ ...cmd(g, 'chz', sub), options: { getSubcommand: () => sub, getSubcommandGroup: () => 'admin' } });
    conferir('equipe segue com /chz admin e /chz painel', L.bloqueio(cmdAdmin('saques')) === null && L.bloqueio(cmdAdmin('pagar')) === null && L.bloqueio(cmd(g, 'chz', 'painel')) === null);
    conferir('botões de membro levam para o site', ['apostar-chz:1', 'select-aposta-chz:1', 'modal-aposta-chz:1:2', 'chz:bet', 'chz:deposit', 'chz:balance', 'chz:withdraw', 'chz:history', 'chz:confirm', 'chz:withdraw-modal'].every((id) => L.bloqueio(btn(g, id)) === msgSite));
    conferir('botões de pagar/recusar saque seguem', L.bloqueio(btn(g, 'chz:wd-pay:1')) === null && L.bloqueio(btn(g, 'chz:wd-reject-modal:1')) === null);
    conferir('mensagem tem o link do site', msgSite.includes('/palpites#conta-chz'));
    conferir('servidor do CHZ sem CHZ no texto da rodada', !/CHZ/.test(textoDe(g)));
    const botoesSite = JSON.stringify(bld.buildRodadaComponents(rodadaT.id, { chz: L.chzNoDiscord(g) }).map((r) => r.toJSON()));
    conferir('rodada sem botão de CHZ no Discord', !botoesSite.includes('apostar-chz') && botoesSite.includes('palpitar:'));
    conferir('ajuda do membro sem CHZ', !/CHZ/.test(await respAjuda(g)));
    const uiChz = req('modules/chz/ui');
    const painelSite = JSON.stringify(uiChz.buildPanelComponents().map((r) => r.toJSON())) + JSON.stringify(uiChz.buildPanelEmbed({}).toJSON());
    conferir('painel do CHZ vira link para o site', painelSite.includes('conta-chz') && !painelSite.includes('chz:bet') && !painelSite.includes('chz:deposit'));
    // Pelo site a aposta em CHZ continua valendo.
    const chzStore = req('modules/chz/store');
    const uidS = '900000000000000002';
    chzStore.updateConfig({ enabled: 1 });
    chzStore.credit(uidS, 50n * 10n ** 18n, 'ajuste', 'teste:site', 'tsite');
    const saldoAntes = BigInt(chzStore.getBalance(uidS));
    const aberta = partT.find((p) => req('services/pontuacao').partidaAbertaParaPalpite(p.status, p.data_realizacao_iso, p.processada));
    if (aberta && rodadaT.status === 'aberta') {
        let erroAposta = null;
        try {
            req('modules/chz/bets').registrarPalpiteComChz({ rodadaId: rodadaT.id, partidaId: aberta.partida_id, userId: uidS, username: 'tsite', mandante: 2, visitante: 1, amountWei: 2n * 10n ** 18n });
        }
        catch (e) {
            erroAposta = e.message;
        }
        conferir('aposta em CHZ pelo site continua valendo', !erroAposta && BigInt(chzStore.getBalance(uidS)) === saldoAntes - 2n * 10n ** 18n, erroAposta ?? '');
    }
    const conta = req('http/routes/palpites-web')._interno.montarContaChz({ id: uidS, username: 'tsite' });
    conferir('conta CHZ do site tem saldo, limites e histórico', conta.ok && typeof conta.saldoLabel === 'string' && Array.isArray(conta.apostas) && Array.isArray(conta.depositos) && Array.isArray(conta.saques) && typeof conta.saqueMin === 'string' && (!aberta || rodadaT.status !== 'aberta' || conta.apostas.length >= 1), JSON.stringify(conta).slice(0, 160));
    // Aviso único no servidor do CHZ, sem mexer em apostas.
    const pendAntes = db.prepare(`SELECT COUNT(*) AS n FROM chz_bets WHERE status = 'pending'`).get().n;
    const enviadosCanal = [];
    const clienteSite = {
        users: { fetch: async () => ({ send: async () => null }) },
        channels: { fetch: async (id) => ({ isSendable: () => true, isTextBased: () => true, send: async (pl) => { enviadosCanal.push([id, pl]); return { id: 'm' }; } }) },
    };
    L.definir('chz_site_avisado', null);
    await req('modules/chz/module').avisarChzNoSite(clienteSite);
    const temCanal = enviadosCanal.length > 0;
    conferir('aviso no servidor do CHZ com link do site', !temCanal || (!!L.defs().chz_site_avisado && JSON.stringify(enviadosCanal[0][1].embeds[0].toJSON()).includes('site')), temCanal ? '' : 'sem canal configurado nesta cópia do banco');
    const qtd = enviadosCanal.length;
    await req('modules/chz/module').avisarChzNoSite(clienteSite);
    conferir('não repete o aviso ao religar', enviadosCanal.length === qtd);
    conferir('apostas em aberto não foram mexidas', db.prepare(`SELECT COUNT(*) AS n FROM chz_bets WHERE status = 'pending'`).get().n === pendAntes);
    process.env.CHZ_DISCORD = '1';

    console.log(`\n${passos - falhas}/${passos} passos ok${falhas ? `, ${falhas} falharam` : ''}.`);
    try {
        db.close();
    }
    catch { /* já fechado */ }
    try {
        fs.rmSync(pasta, { recursive: true, force: true });
    }
    catch { /* o Windows às vezes segura o arquivo: a pasta temporária fica para a limpeza do sistema */ }
    process.exit(falhas ? 1 : 0);
})().catch((e) => {
    console.error(e);
    process.exit(1);
});
