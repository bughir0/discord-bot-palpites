// Compila o site de palpites (site-palpites/) e copia para os dois lugares onde ele é servido:
//   1. web/site            → servido pelo próprio bot em /palpites (API no mesmo domínio)
//   2. dapp/public/palpites → servido pelo Vercel em /palpites (API no bot, via NEXT_PUBLIC_BOT_API_URL)
//
// Uso: npm run build:palpites
//      (opcional) NEXT_PUBLIC_BOT_API_URL=https://outro-endereco npm run build:palpites
import { execSync } from 'node:child_process';
import { cpSync, existsSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const site = join(raiz, 'site-palpites');
const apiBot = (process.env.NEXT_PUBLIC_BOT_API_URL || 'https://palpito-api.squareweb.app').replace(/\/+$/, '');

const rodar = (cmd, env = {}) => execSync(cmd, { cwd: site, stdio: 'inherit', env: { ...process.env, ...env } });

if (!existsSync(join(site, 'node_modules'))) rodar('npm ci');

const gerar = (destino, env) => {
  rmSync(join(site, 'out'), { recursive: true, force: true });
  rodar('npx next build', env);
  rmSync(destino, { recursive: true, force: true });
  cpSync(join(site, 'out'), destino, { recursive: true });
  console.log(`✔ ${destino}`);
};

gerar(join(raiz, 'web', 'site'), { NEXT_PUBLIC_BOT_API_URL: '' });
gerar(join(raiz, 'dapp', 'public', 'palpites'), { NEXT_PUBLIC_BOT_API_URL: apiBot });
console.log(`Pronto. No Vercel, o site chama o bot em ${apiBot}.`);
