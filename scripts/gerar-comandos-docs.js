/**
 * Gera dapp/lib/comandos.json com todos os slash commands do bot (para a página /documentacao).
 * Rode depois de mudar comandos:  node scripts/gerar-comandos-docs.js
 * (precisa das dependências do bot instaladas; usa variáveis falsas só para carregar os módulos).
 */
Object.assign(process.env, { DISCORD_TOKEN: process.env.DISCORD_TOKEN || 'x', DISCORD_CLIENT_ID: process.env.DISCORD_CLIENT_ID || 'x', API_FUTEBOL_KEY: process.env.API_FUTEBOL_KEY || 'x' });
const fs = require('node:fs');
const path = require('node:path');
const { modules } = require('../dist/core/registry');
const { maintenanceCommand } = require('../dist/commands/maintenance');

const opcoes = (lista = []) => lista.filter((o) => o.type > 2).map((o) => ({ nome: o.name, descricao: o.description, obrigatoria: !!o.required }));
const sub = (o) => ({ nome: o.name, descricao: o.description, opcoes: opcoes(o.options) });
function comando(modulo, c) {
  const j = c.data.toJSON();
  const subs = [];
  for (const o of j.options ?? []) {
    if (o.type === 1) subs.push(sub(o));
    if (o.type === 2) for (const s of o.options ?? []) subs.push({ ...sub(s), nome: `${o.name} ${s.name}` });
  }
  return { modulo, nome: j.name, descricao: j.description, equipe: j.default_member_permissions != null, subcomandos: subs, opcoes: opcoes(j.options) };
}
const lista = modules.flatMap((m) => m.commands.map((c) => comando(m.id, c)));
lista.push(comando('manutencao', maintenanceCommand));
const destino = path.join(__dirname, '..', 'dapp', 'lib', 'comandos.json');
fs.writeFileSync(destino, JSON.stringify({ geradoEm: new Date().toISOString().slice(0, 10), comandos: lista }, null, 1) + '\n');
console.log(`${lista.length} comandos -> ${path.relative(process.cwd(), destino)}`);
