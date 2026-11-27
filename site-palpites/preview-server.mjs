// Prévia local do site exportado (sem API: abre em modo prévia). Uso: node preview-server.mjs
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'out');
const tipos = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.txt': 'text/plain', '.json': 'application/json', '.png': 'image/png' };
http.createServer((req, res) => {
  let url = decodeURIComponent((req.url || '/').split('?')[0]);
  if (url === '/' ) { res.writeHead(302, { Location: '/palpites' }); return res.end(); }
  if (!url.startsWith('/palpites')) { res.writeHead(404); return res.end('nao encontrado'); }
  let rel = url.slice('/palpites'.length) || '/index.html';
  if (rel === '/') rel = '/index.html';
  const alvo = path.resolve(raiz, '.' + rel);
  if (!alvo.startsWith(raiz)) { res.writeHead(403); return res.end(); }
  const arquivo = fs.existsSync(alvo) && fs.statSync(alvo).isFile() ? alvo : fs.existsSync(alvo + '.html') ? alvo + '.html' : null;
  if (!arquivo) { res.writeHead(404); return res.end('nao encontrado'); }
  res.writeHead(200, { 'Content-Type': tipos[path.extname(arquivo)] || 'application/octet-stream' });
  fs.createReadStream(arquivo).pipe(res);
}).listen(3100, () => console.log('Prévia em http://localhost:3100/palpites'));
