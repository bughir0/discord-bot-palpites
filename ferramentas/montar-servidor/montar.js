#!/usr/bin/env node
/**
 * Montador do servidor oficial do Palpito (roda no seu computador).
 *
 *   npm run montar-servidor        →  abre http://localhost:3210
 *
 * 1. Cole o token do bot (ou aponte o arquivo .env). O token fica só na memória deste processo:
 *    não é salvo, não aparece no terminal e a página só aceita conexões do próprio computador.
 * 2. Adicione o bot ao servidor pelo link mostrado e escolha o servidor na lista.
 * 3. Veja a prévia e toque em Montar: cargos, categorias, canais, permissões, ajustes do servidor e
 *    mensagens de boas-vindas são criados. Rodar de novo não duplica nada (compara pelos nomes).
 *
 * O molde do servidor fica em estrutura.js. Sem dependências: só Node 18+.
 */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { exec } = require('node:child_process');
const E = require('./estrutura');

const PORTA = Number(process.env.PORTA || 3210);
const API = (process.env.DISCORD_API || 'https://discord.com/api/v10').replace(/\/+$/, '');
const PERMISSOES_BOT = '268823632'; // as mesmas do convite do site (sem Administrador)
const PERMISSOES_MONTAGEM = '8'; // Administrador: para criar o cargo da equipe e todas as permissões; depois pode tirar

let token = null;
let botInfo = null;

/* ================================================================ Discord REST */
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
async function discord(metodo, rota, corpo, motivo) {
  if (!token) throw new Error('Conecte o bot primeiro.');
  for (let tentativa = 0; tentativa < 6; tentativa++) {
    const r = await fetch(`${API}${rota}`, {
      method: metodo,
      headers: {
        Authorization: `Bot ${token}`,
        'Content-Type': 'application/json',
        'User-Agent': 'PalpitoMontador (local, 1.0)',
        ...(motivo ? { 'X-Audit-Log-Reason': encodeURIComponent(motivo) } : {}),
      },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
    });
    if (r.status === 429) {
      const j = await r.json().catch(() => ({}));
      await espera(Math.ceil((Number(j.retry_after) || 1) * 1000) + 250);
      continue;
    }
    if (r.headers.get('x-ratelimit-remaining') === '0')
      await espera(Math.ceil(Number(r.headers.get('x-ratelimit-reset-after') || 0) * 1000));
    if (r.status === 204) return null;
    const j = await r.json().catch(() => null);
    if (!r.ok) {
      const msg = j?.message ? `${j.message}${j.code ? ` (código ${j.code})` : ''}` : `HTTP ${r.status}`;
      const e = new Error(r.status === 401 ? 'Token inválido. Confira no Discord Developer Portal → Bot → Reset Token.' : r.status === 403 ? `Sem permissão no Discord: ${msg}` : msg);
      e.status = r.status;
      throw e;
    }
    return j;
  }
  throw new Error('O Discord pediu para esperar várias vezes seguidas. Tente de novo em um minuto.');
}

/* ================================================================ montagem */
const normal = (s) => String(s ?? '').normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, '').toLowerCase();
const s = (n) => n.toString();

function sobrescritas(modo, ids, canal = {}) {
  const lista = [];
  const L = canal.leitura || modo === 'leitura';
  if (modo === 'equipe') {
    lista.push({ id: ids.everyone, type: 0, allow: '0', deny: s(E.P.VER) });
    lista.push({ id: ids.equipe, type: 0, allow: s(E.P.VER | E.ESCRITA | E.P.HISTORICO | E.P.ANEXOS | E.P.LINKS), deny: '0' });
    if (canal.soEquipe) lista.push({ id: ids.moderacao, type: 0, allow: '0', deny: s(E.P.VER) });
    else lista.push({ id: ids.moderacao, type: 0, allow: s(E.P.VER | E.ESCRITA | E.P.HISTORICO | E.P.ANEXOS | E.P.LINKS), deny: '0' });
  }
  else if (L) {
    lista.push({ id: ids.everyone, type: 0, allow: s(E.P.VER | E.P.HISTORICO | E.P.REAGIR | E.P.COMANDOS), deny: s(E.ESCRITA) });
    lista.push({ id: ids.equipe, type: 0, allow: s(E.ESCRITA | E.P.MENCIONAR_TODOS), deny: '0' });
  }
  if (modo === 'equipe' || L) lista.push({ id: ids.bot, type: 1, allow: s(E.BOT_NO_CANAL), deny: '0' });
  return lista;
}

/** O que existe e o que falta no servidor (sem mudar nada). */
async function planejar(guildId) {
  const [guild, cargos, canais] = await Promise.all([
    discord('GET', `/guilds/${guildId}`),
    discord('GET', `/guilds/${guildId}/roles`),
    discord('GET', `/guilds/${guildId}/channels`),
  ]);
  const cargoExiste = (nome) => cargos.find((c) => normal(c.name) === normal(nome));
  const categoriaDe = (nome) => canais.find((c) => c.type === 4 && normal(c.name) === normal(nome));
  const plano = {
    guild: { id: guild.id, nome: guild.name, icone: guild.icon ? `https://cdn.discordapp.com/icons/${guild.id}/${guild.icon}.png?size=128` : null },
    cargos: E.CARGOS.map((c) => ({ nome: c.nome, cor: `#${c.cor.toString(16).padStart(6, '0')}`, existe: !!cargoExiste(c.nome) })),
    categorias: E.CATEGORIAS.map((cat) => {
      const existente = categoriaDe(cat.nome);
      return {
        nome: cat.nome,
        modo: cat.modo,
        existe: !!existente,
        canais: cat.canais.map((ch) => ({
          nome: ch.nome,
          tipo: ch.tipo === 'voz' ? 'voz' : 'texto',
          leitura: !!ch.leitura || cat.modo === 'leitura',
          existe: canais.some((c) => (existente && c.parent_id === existente.id && normal(c.name) === normal(ch.nome)) || (c.type !== 4 && c.name === ch.nome)),
        })),
      };
    }),
  };
  plano.faltam = plano.cargos.filter((c) => !c.existe).length + plano.categorias.reduce((n, c) => n + (c.existe ? 0 : 1) + c.canais.filter((x) => !x.existe).length, 0);
  return plano;
}

function trocar(texto, ctx) {
  return String(texto)
    .replace(/\{site\}/g, ctx.site)
    .replace(/\{convite\}/g, ctx.convite)
    .replace(/\{canal:([a-z-]+)\}/g, (_, k) => (ctx.canais[k] ? `<#${ctx.canais[k]}>` : `#${k}`))
    .replace(/\{cargo:([a-z-]+)\}/g, (_, k) => (ctx.cargos[k] ? `<@&${ctx.cargos[k]}>` : k));
}

/** Monta o servidor e vai contando o que fez em `avisar(linha)`. */
async function montar(guildId, opcoes, avisar) {
  const ok = (texto) => avisar({ tipo: 'ok', texto });
  const pulou = (texto) => avisar({ tipo: 'pulou', texto });
  const aviso = (texto) => avisar({ tipo: 'aviso', texto });
  const motivo = 'Montador do Palpito';
  const eu = botInfo;
  const guild = await discord('GET', `/guilds/${guildId}`);
  let cargos = await discord('GET', `/guilds/${guildId}/roles`);
  let canais = await discord('GET', `/guilds/${guildId}/channels`);
  avisar({ tipo: 'etapa', texto: `Montando ${guild.name}` });

  /* Cargos */
  avisar({ tipo: 'etapa', texto: 'Cargos' });
  const ids = { everyone: guildId, bot: eu.id };
  for (const c of E.CARGOS) {
    const existente = cargos.find((x) => normal(x.name) === normal(c.nome));
    if (existente) {
      ids[c.chave] = existente.id;
      pulou(`Cargo ${c.nome} já existe`);
      continue;
    }
    const novo = await discord('POST', `/guilds/${guildId}/roles`, {
      name: c.nome, color: c.cor, hoist: c.separado, mentionable: c.mencionavel, permissions: s(c.permissoes),
    }, motivo);
    ids[c.chave] = novo.id;
    ok(`Cargo ${c.nome} criado`);
  }
  // Ordem: logo abaixo do cargo do bot, na ordem do molde.
  cargos = await discord('GET', `/guilds/${guildId}/roles`);
  const cargoBot = cargos.filter((r) => r.tags?.bot_id === eu.id).sort((a, b) => b.position - a.position)[0];
  if (cargoBot) {
    const nossos = E.CARGOS.map((c) => ids[c.chave]);
    const topo = cargoBot.position - 1;
    const posicoes = nossos.map((id, i) => ({ id, position: Math.max(1, topo - i) }));
    try {
      await discord('PATCH', `/guilds/${guildId}/roles`, posicoes, motivo);
      ok('Cargos organizados abaixo do cargo do bot');
    }
    catch (e) {
      aviso(`Não consegui ordenar os cargos (${e.message}). Arraste-os em Configurações do servidor → Cargos.`);
    }
  }

  /* Categorias e canais */
  const ctxCanais = {};
  for (const cat of E.CATEGORIAS) {
    avisar({ tipo: 'etapa', texto: cat.nome });
    let categoria = canais.find((c) => c.type === 4 && normal(c.name) === normal(cat.nome));
    if (categoria)
      pulou('Categoria já existe');
    else {
      categoria = await discord('POST', `/guilds/${guildId}/channels`, { name: cat.nome, type: 4, permission_overwrites: sobrescritas(cat.modo, ids) }, motivo);
      canais.push(categoria);
      ok('Categoria criada');
    }
    for (const ch of cat.canais) {
      // Reaproveita só o que é nosso: nome parecido na mesma categoria ou nome idêntico em outro lugar.
      // (O #geral que todo servidor novo traz não conta como o nosso "💬・geral".)
      const existente = canais.find((c) => normal(c.name) === normal(ch.nome) && c.parent_id === categoria.id)
        ?? canais.find((c) => c.type !== 4 && c.name === ch.nome);
      if (existente) {
        ctxCanais[ch.chave] = existente.id;
        pulou(`${ch.nome} já existe`);
        continue;
      }
      const corpo = {
        name: ch.nome,
        type: ch.tipo === 'voz' ? 2 : 0,
        parent_id: categoria.id,
        permission_overwrites: sobrescritas(cat.modo, ids, ch),
      };
      if (ch.topico && ch.tipo !== 'voz') corpo.topic = ch.topico;
      const novo = await discord('POST', `/guilds/${guildId}/channels`, corpo, motivo);
      canais.push(novo);
      ctxCanais[ch.chave] = novo.id;
      ok(`${ch.nome} criado`);
    }
  }

  /* Ajustes do servidor */
  if (opcoes.ajustes) {
    avisar({ tipo: 'etapa', texto: 'Ajustes do servidor' });
    const corpo = {
      system_channel_id: ctxCanais['boas-vindas'] ?? null,
      default_message_notifications: 1, // só menções: servidor grande não notifica cada mensagem
      explicit_content_filter: 2, // filtra mídia explícita de todos
      verification_level: 1, // e-mail verificado
    };
    if (opcoes.nome && opcoes.nome !== guild.name) corpo.name = opcoes.nome;
    const icone = path.join(__dirname, '..', '..', 'dapp', 'public', 'icone-512.png');
    if (opcoes.icone && fs.existsSync(icone)) corpo.icon = `data:image/png;base64,${fs.readFileSync(icone).toString('base64')}`;
    try {
      await discord('PATCH', `/guilds/${guildId}`, corpo, motivo);
      ok(`Notificações só por menção, filtro de mídia, verificação por e-mail${corpo.icon ? ', ícone do Palpito' : ''} e canal de entrada em #boas-vindas`);
    }
    catch (e) {
      aviso(`Ajustes do servidor: ${e.message}`);
    }
  }

  /* Mensagens */
  if (opcoes.mensagens) {
    avisar({ tipo: 'etapa', texto: 'Mensagens' });
    const app = await discord('GET', '/oauth2/applications/@me');
    const ctx = { site: (opcoes.site || 'https://palpito-discord.vercel.app').replace(/\/+$/, ''), convite: linkConvite(app.id, PERMISSOES_BOT), canais: ctxCanais, cargos: ids };
    for (const m of E.MENSAGENS) {
      const canalId = ctxCanais[m.canal];
      if (!canalId) continue;
      const titulo = m.embeds[0].titulo;
      const recentes = await discord('GET', `/channels/${canalId}/messages?limit=50`).catch(() => []);
      if (recentes.some((x) => x.author?.id === eu.id && x.embeds?.some((e) => e.title === titulo))) {
        pulou(`Mensagem "${titulo}" já publicada`);
        continue;
      }
      const corpo = {
        embeds: m.embeds.map((e) => ({ color: e.cor, title: e.titulo, description: trocar(e.texto.join('\n'), ctx) })),
        allowed_mentions: { parse: [] },
      };
      if (m.botoes?.length)
        corpo.components = [{ type: 1, components: m.botoes.map((b) => ({ type: 2, style: 5, label: b.rotulo, url: trocar(b.url, ctx) })) }];
      await discord('POST', `/channels/${canalId}/messages`, corpo);
      ok(`Mensagem "${titulo}" publicada`);
    }
  }

  avisar({ tipo: 'fim', canais: ctxCanais, guild: { id: guildId, nome: opcoes.nome || guild.name } });
}

function linkConvite(appId, permissoes) {
  return `https://discord.com/oauth2/authorize?${new URLSearchParams({ client_id: appId, permissions: permissoes, scope: 'bot applications.commands' })}`;
}

/* ================================================================ servidor local */
function lerToken({ token: t, caminho }) {
  if (t) return String(t).trim().replace(/^Bot\s+/i, '');
  // Procura o .env do bot: o caminho informado, a raiz do repositório ou a pasta Palpito ao lado.
  const candidatos = caminho ? [String(caminho)] : [path.join(__dirname, '..', '..', '.env'), path.join(__dirname, '..', '..', '..', 'Palpito', '.env'), path.join(process.cwd(), '.env')];
  const arquivo = candidatos.map((c) => path.resolve(c)).find((c) => fs.existsSync(c));
  if (!arquivo) throw new Error('Não achei o .env do bot. Cole o token no campo acima.');
  const linha = fs.readFileSync(arquivo, 'utf8').split(/\r?\n/).find((l) => /^\s*DISCORD_TOKEN\s*=/.test(l));
  if (!linha) throw new Error('O arquivo não tem DISCORD_TOKEN.');
  return linha.split('=').slice(1).join('=').trim().replace(/^["']|["']$/g, '');
}
async function conectar(corpo) {
  token = lerToken(corpo);
  if (!/^[\w-]{20,}\.[\w-]{4,}\.[\w-]{20,}$/.test(token)) {
    token = null;
    throw new Error('Isso não parece um token de bot. Copie em Discord Developer Portal → seu app → Bot → Reset Token.');
  }
  try {
    const [eu, app] = await Promise.all([discord('GET', '/users/@me'), discord('GET', '/oauth2/applications/@me')]);
    botInfo = { id: eu.id, nome: eu.global_name || eu.username, avatar: eu.avatar ? `https://cdn.discordapp.com/avatars/${eu.id}/${eu.avatar}.png?size=128` : null, appId: app.id };
  }
  catch (e) {
    token = null;
    botInfo = null;
    throw e;
  }
  return { bot: botInfo, conviteMontagem: linkConvite(botInfo.appId, PERMISSOES_MONTAGEM), convite: linkConvite(botInfo.appId, PERMISSOES_BOT) };
}
async function listarServidores() {
  const lista = await discord('GET', '/users/@me/guilds?limit=200');
  return lista.map((g) => ({ id: g.id, nome: g.name, icone: g.icon ? `https://cdn.discordapp.com/icons/${g.id}/${g.icon}.png?size=64` : null }));
}

function json(res, status, dados) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(dados));
}
function lerCorpo(req) {
  return new Promise((ok, falha) => {
    let b = '';
    req.on('data', (c) => {
      b += c;
      if (b.length > 1e6) req.destroy();
    });
    req.on('end', () => {
      try {
        ok(b ? JSON.parse(b) : {});
      }
      catch {
        falha(new Error('Pedido inválido.'));
      }
    });
  });
}

const servidor = http.createServer(async (req, res) => {
  // Só o próprio computador: recusa outros hosts (proteção contra sites tentando chamar o localhost).
  const host = String(req.headers.host || '');
  if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)) return json(res, 403, { erro: 'Acesso só pelo localhost.' });
  if (req.method === 'POST' && req.headers.origin && !/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.origin))
    return json(res, 403, { erro: 'Origem não permitida.' });
  const url = new URL(req.url, `http://${host}`);
  try {
    if (req.method === 'GET' && url.pathname === '/') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      return res.end(fs.readFileSync(path.join(__dirname, 'pagina.html')));
    }
    if (req.method === 'GET' && url.pathname === '/icone.png') {
      res.writeHead(200, { 'Content-Type': 'image/png' });
      return res.end(fs.readFileSync(path.join(__dirname, '..', '..', 'dapp', 'public', 'icone-192.png')));
    }
    if (req.method === 'GET' && url.pathname === '/api/estado')
      return json(res, 200, { conectado: !!botInfo, bot: botInfo, conviteMontagem: botInfo ? linkConvite(botInfo.appId, PERMISSOES_MONTAGEM) : null, convite: botInfo ? linkConvite(botInfo.appId, PERMISSOES_BOT) : null });
    if (req.method === 'POST' && url.pathname === '/api/conectar')
      return json(res, 200, await conectar(await lerCorpo(req)));
    if (req.method === 'POST' && url.pathname === '/api/sair') {
      token = null;
      botInfo = null;
      return json(res, 200, { ok: true });
    }
    if (req.method === 'GET' && url.pathname === '/api/servidores')
      return json(res, 200, { servidores: await listarServidores() });
    if (req.method === 'GET' && url.pathname === '/api/plano') {
      const g = url.searchParams.get('guild');
      if (!/^\d{15,22}$/.test(g || '')) return json(res, 400, { erro: 'Servidor inválido.' });
      return json(res, 200, await planejar(g));
    }
    if (req.method === 'POST' && url.pathname === '/api/montar') {
      const corpo = await lerCorpo(req);
      if (!/^\d{15,22}$/.test(corpo.guild || '')) return json(res, 400, { erro: 'Servidor inválido.' });
      res.writeHead(200, { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store' });
      const avisar = (linha) => res.write(`${JSON.stringify(linha)}\n`);
      try {
        await montar(corpo.guild, { ajustes: !!corpo.ajustes, mensagens: !!corpo.mensagens, icone: !!corpo.icone, nome: String(corpo.nome || '').slice(0, 100), site: String(corpo.site || '') }, avisar);
      }
      catch (e) {
        avisar({ tipo: 'erro', texto: e.message });
      }
      return res.end();
    }
    json(res, 404, { erro: 'Não encontrado.' });
  }
  catch (e) {
    json(res, e.status === 401 ? 401 : 400, { erro: e.message });
  }
});

if (require.main === module) {
  servidor.listen(PORTA, '127.0.0.1', () => {
    const url = `http://localhost:${PORTA}`;
    console.log(`\n  Montador do servidor do Palpito: ${url}\n  (Ctrl+C para fechar. O token fica só na memória deste processo.)\n`);
    if (!process.env.NAO_ABRIR) {
      const cmd = process.platform === 'win32' ? `start "" "${url}"` : process.platform === 'darwin' ? `open "${url}"` : `xdg-open "${url}"`;
      exec(cmd, () => null);
    }
  });
}
module.exports = { servidor, montar, planejar, sobrescritas, _definirToken: (t, b) => { token = t; botInfo = b; } };
