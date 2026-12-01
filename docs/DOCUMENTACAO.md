# Palpito: documentação técnica

Manual de quem mantém o bot e o site. A documentação para membros e o guia da equipe ficam no site, em
`/documentacao`; as notas de cada atualização ficam em `/novidades`.

## Visão geral

| Parte | Onde roda | Pasta |
|---|---|---|
| Bot do Discord + API HTTP | Square Cloud (`palpito-api.squareweb.app`) | `dist/` (JavaScript CommonJS, sem build) |
| Site (dApp) | Vercel (`palpito-discord.vercel.app`) | `dapp/` (Next 14, app router, Tailwind) |
| Site de palpites | Servido pelo dApp em `/palpites` e pelo bot | `site-palpites/` → `dapp/public/palpites` e `web/site` |

Banco: SQLite (`better-sqlite3`) em `DATABASE_PATH` (padrão `./data/palpites.db`), modo WAL. As tabelas são
criadas e migradas sozinhas ao iniciar (`dist/db/*` e, para os recursos novos, dentro de cada serviço).

## Bot público (vários servidores, uma liga)

- O **servidor oficial** (dono da liga: rodadas, palpites, ranking, regras de pontuação e prêmios) e o **servidor do CHZ** são escolhidos pelo dono do bot com `/dono`, que lista todos os servidores. A escolha fica no banco (`liga_definicoes`); `DISCORD_GUILD_ID` e `CHZ_GUILD_ID` no `.env` só valem enquanto ninguém escolheu. `config.env.discordGuildId` é lido do banco a cada uso.
- Trocar o oficial (`liga.moverLiga`) leva as rodadas e as regras e configurações da liga para o novo servidor; o antigo vira parceiro, mantém os canais, a mensagem da rodada aberta e os cargos de cor/rei, e o CHZ fica onde estava. Depois, configure os canais no novo oficial.
- O dono do bot é `MAINTENANCE_OWNER_ID`.
- **Servidor oficial do Palpito:** convite `https://discord.gg/J58UZEQcx2` (`SERVIDOR_OFICIAL_URL`), ID `1577105655196819456` (`SERVIDOR_OFICIAL_ID`). Na primeira vez que o bot liga nele sem oficial escolhido, `configurarOficialInicial` move a liga para lá (o antigo vira parceiro e fica com o CHZ), liga os canais e cargos pelo nome (rodada, resultados, rei-e-rankings, alertas, backup, ao-vivo, Palpiteiro, Rei da Rodada) e publica a Central. Roda uma vez (`oficial_inicial_feito`).
- Cada servidor que adiciona o bot recebe a mensagem da rodada no próprio canal (`/servidor canais`) e joga a mesma liga. A publicação fica em `rodada_publicacoes`; a rotina de 15 em 15 min leva a rodada aberta a servidores novos. Resultados vão para cada servidor (`resultado_publicacoes`).
- `guild_config` guarda canais e cargos de cada servidor; os campos da liga (`campeonato_id`, `pontos_*`, `aposta_mult_*`, `auto_*`) sempre vêm do oficial (`configService.getOrCreate`) e só o oficial os muda.
- Comandos da liga (abrir/fechar rodada, pontos manuais, `/equipe`, `/config-jogos`, `/parceiros`...) são registrados só no servidor oficial, e os de CHZ (`/chz`, `/setup-wallets`, `/admin-wallets`) só no servidor do CHZ; `services/liga.js` também bloqueia esses comandos, subcomandos (`/copa criar`, `/bolao-temporada abrir`...) e os botões de CHZ fora do oficial.
- **Parceiros:** pontos criados pela equipe de um servidor (evento, quiz, relâmpago, prêmio de bingo, ajustes) só valem se o servidor for parceiro (`/parceiros`). O controle é feito em `addSaldo` pelo contexto da interação (`AsyncLocalStorage`).
- Anúncios da liga (rei, divisões, copa, resumo semanal) e gols ao vivo vão para o canal do oficial e para os canais de anúncios/ao vivo de cada servidor (tabela `servidores`). Cargo do rei: `/config-jogos rei` no oficial e `/servidor cargos rei` nos outros. Cargos de time e cores de nome existem só no oficial.
- Site: qualquer conta do Discord com 7+ dias palpita (Grátis e Pimentinhas); CHZ e carteira exigem ser membro do oficial.
- **CHZ só no site (01/12/2026):** `services/chzSite.js` (`soNoSite()`; `CHZ_DISCORD=1` no .env traz de volta). No Discord, `liga.bloqueio` manda para o site todo `/chz` de membro (só `/chz admin` e `/chz painel` seguem) e os botões `apostar-chz`/`chz:*` de membro; `liga.chzNoDiscord(g)` decide se a rodada, a Central e o `/ajuda` mostram CHZ. O painel do CHZ vira um link para `/palpites#conta-chz`, e ao ligar o bot avisa uma vez no servidor do CHZ (`chz_site_avisado` em `liga_definicoes`). No site: `GET /api/chz` (conta), `POST /api/chz/confirmar` (hash) e `POST /api/chz/sacar` (valor, endereço); o saque cai no canal de logs do CHZ com os botões de pagar/recusar, como antes. `GET /api/convite` devolve o link para adicionar o bot (permissões 268823632).
- Intents privilegiadas (Server Members e Message Content): com mais de 100 servidores, o Discord exige verificar o bot e justificar essas intents.

## Estrutura do bot (`dist/`)

- `index.js` liga tudo: banco, cliente do Discord, eventos, rotinas e servidor HTTP.
- `core/registry.js` lista os módulos. Cada módulo exporta `{ id, label, commands, handleInteraction?, onReady?, registerJobs? }`.
- `events/interactionCreate.js` registra o uso (`bot_uso`) e repassa a interação aos módulos, em ordem.
- `events/ready.js` registra os slash commands quando a lista muda (desligue com `AUTO_REGISTER_COMMANDS=false`).

| Módulo | O que faz | Arquivos principais |
|---|---|---|
| palpites | Rodadas, palpites, Pimentinhas, ranking, resultados | `commands/index.js`, `services/rodadaService.js`, `services/apostas.js`, `jobs/*` |
| points | Pontos, loja, transferências | `modules/points/*` (`store.js`: `addSaldo`, `debitSaldo`) |
| wallets / chz | Carteiras verificadas por assinatura, depósito, aposta e saque em CHZ | `modules/wallets/*`, `modules/chz/*` |
| events | Eventos com participação e pontos | `modules/events/*` |
| quiz | Quiz ao vivo (dados em `data/quiz-data.json`) | `modules/quiz/*` |
| seasons | Temporadas de 6 meses | `modules/seasons/*` |
| bingo / tickets | Bingo de fichas; atendimento | `modules/bingo/*`, `modules/tickets/*` |
| ajuda | `/ajuda` e `/ajuda-staff` | `modules/ajuda/module.js` |
| estatisticas | `/estatisticas`, nomes e fotos (cache em `pessoas_cache`) | `services/estatisticas.js` |
| comunidade | Perfil, conquistas, sequência, ligas, duelos, relâmpago, lembretes, resumo semanal | `services/comunidade.js`, `modules/comunidade/module.js` |
| servidores | Liga pública: `/servidor` (canais e cargos de cada servidor), `/parceiros`, boas-vindas ao entrar num servidor, publicação da rodada nos servidores | `modules/servidores/module.js`, `services/liga.js` |
| painel | Central do Palpito (`/setup-painel`): botões e menus que chamam as mesmas funções dos comandos (`pn:*`) | `modules/painel/module.js` |
| extras | Missões, coringa, bolão da temporada, times, indicação, zebra, ao vivo, backup, alertas, economia, relatório | `services/extras.js`, `modules/extras/module.js` |
| temporada | Loja de visuais, Rei da rodada, divisões, Copa do servidor, álbum de figurinhas, números por time, comparação, retrospectiva e `/config-jogos` (telas `tp:*`, também usadas pela Central) | `services/visuais.js`, `services/competicoes.js`, `services/album.js`, `services/analise.js`, `modules/temporada/module.js` |
| antifraude / push | Regras de duelo e indicação, alertas de fraude; notificações no celular (Web Push, chaves VAPID geradas no banco) | `services/antifraude.js`, `services/push.js` |

### Regras que valem para todo código novo
- Pontos só mudam por `addSaldo`/`debitSaldo` (gravam o extrato `points_ledger` com `source` e `reference`).
- Pagamentos automáticos são idempotentes: marcam a linha (`pago = 1`, `INSERT OR IGNORE`, `UPDATE ... WHERE status = ...`) dentro de uma transação junto com o crédito.
- Saídas públicas (site, API) não expõem IDs do Discord: só nome, foto e, se a pessoa ativou, o `slug` do perfil.
- Rotinas usam `node-cron` com `timezone: 'America/Sao_Paulo'` e são embrulhadas por `seguro()`, que registra a falha e gera alerta.

## Rotinas automáticas

| Quando (Brasília) | O quê | Onde |
|---|---|---|
| `ABRIR_RODADA_CRON` (8h, 14h, 20h) | Abre rodada | `jobs/abrirRodada.js` |
| `ATUALIZAR_JOGOS_CRON` (:10 de cada hora) | Datas, status e anulação de jogos | `jobs/atualizarJogos.js` |
| `VERIFICAR_RESULTADOS_CRON` (a cada 30 min) | Resultados e publicação | `jobs/verificarResultados.js` |
| A cada 30 min | Alertas ao dono (`MAINTENANCE_OWNER_ID`) e canal da equipe | extras |
| A cada 15 min | Avisos de gol (só com canal configurado; pausa se restarem < 40 chamadas da API) | extras |
| A cada 10 min | Lembretes por DM; pagamento de coringa, zebra e indicação | comunidade / extras |
| A cada 5 min | Acerto e expiração de duelos | comunidade |
| A cada minuto | Fecha relâmpagos vencidos | comunidade |
| :07 e :37 | Conquistas e bônus de sequência | comunidade |
| 4h | Backup `data/backups/palpites-*.db.gz` (guarda 14) | extras |
| Segunda 12h | Resumo semanal | comunidade |
| Dia 1–3, 10h | Relatório do mês anterior (uma vez por mês) | extras |
| :05, :15, :25... | Coroa o Rei da rodada, avança a copa e distribui pacotes do álbum | temporada |
| :08, :18, :28... | Avisos no celular de jogo sem palpite (até 2h antes) | temporada |
| Dia 1, 0h10 (e todo dia 6h30, se perdeu) | Fecha o mês das divisões, paga os campeões e monta as séries novas | temporada |

A cota da API Futebol (`API_DAILY_LIMIT`, padrão 100/dia) é contada em `data/api-quota.json`.

## API HTTP do bot

Porta `BOT_API_PORT`/`PORT`. CORS por `BOT_API_CORS_ORIGIN`.

**Públicas**

| Rota | Uso |
|---|---|
| `GET /healthz` | Saúde |
| `GET /api/palpites/publico` | Rodada para a home (cache 60 s) |
| `GET /api/palpites/config`, `/estado`, `/ranking`; `POST /api/palpites` | Site de palpites (Bearer do Discord nas rotas do usuário) |
| `GET/POST /api/carteira*` | Verificação de carteira por assinatura |
| `GET /api/estatisticas` | Página de estatísticas (cache 5 min) |
| `GET /api/comunidade/rodada` · `/hall` · `/agenda` · `/membro/:slug` | Rodada ao vivo, hall da fama, agenda e perfil público |
| `GET /api/temporada/divisoes` · `/copa` · `/reis` · `/liga/:codigo` · `/comparar?a=&b=` | Divisões, copa, reis da rodada, ranking de liga e comparação (só perfis públicos) |
| `GET /api/push/chave`; `POST /api/push/inscrever`, `/api/push/sair` | Notificações no celular (Bearer do Discord nas rotas de inscrição) |

**Da equipe** (sessão do painel repassada pelo proxy `/bot-api` do dApp, ou cabeçalho `x-bot-api-key` = `BOT_API_KEY`)

| Rota | Uso |
|---|---|
| `/config`, `/quizzes*`, `/status` | Painel do quiz |
| `GET /equipe/canais`, `GET /equipe/painel` | Canais do servidor; relâmpagos, economia e backups |
| `POST /equipe/relampago`, `POST /equipe/relampago/:id/resolver` | Criar e resolver relâmpago |
| `POST /equipe/anuncio` | Publicar anúncio (registrado em `admin_logs`) |
| `/api/site/auth/*` | Login do painel |

## Variáveis de ambiente (`.env`)

Obrigatórias: `DISCORD_TOKEN`, `DISCORD_CLIENT_ID`, `API_FUTEBOL_KEY`, `DISCORD_GUILD_ID`.

| Grupo | Variáveis |
|---|---|
| Site e API | `PUBLIC_SITE_URL`, `BOT_API_PORT`/`PORT`, `BOT_API_CORS_ORIGIN`, `BOT_API_KEY` |
| Painel | `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `ADMIN_PASSWORD_RESET`, `ADMIN_ROLE_IDS`, `STAFF_ROLE_IDS` |
| Rotinas | `ABRIR_RODADA_CRON`, `ATUALIZAR_JOGOS_CRON`, `VERIFICAR_RESULTADOS_CRON`, `API_DAILY_LIMIT`, `CAMPEONATO_ID`, `AUTO_REGISTER_COMMANDS`, `DISCORD_GLOBAL_COMMANDS` |
| Pontos e apostas | `POINTS_*`, `APOSTA_MIN`, `APOSTA_MAX`, `APOSTA_MULT_EXATO`, `APOSTA_MULT_VENCEDOR` |
| CHZ | `CHZ_DISCORD` (1 = CHZ também no Discord), `CHZ_NETWORK`, `CHZ_RPC_URL`, `CHZ_CHAIN_ID`, `CHZ_DEPOSIT_ADDRESS`, `CHZ_MIN_CONFIRMATIONS`, `CHZ_SCAN_BLOCKS_PER_CYCLE`, `CHZ_WATCHER_CRON`, `CHZ_EXPLORER_BASE_URL`, `CHZ_ADMIN_ROLE_IDS` |
| Logs | `LOG_LEVEL`, `LOG_CONSOLE_LEVEL`, `LOG_WEBHOOK_URL`, `LOG_WEBHOOK_MIN_LEVEL`, `LOG_WEBHOOK_MIRROR_CONSOLE`, `ADMIN_LOG_CHANNEL_ID`, `CO_LOG_CHANNEL_ID`, `CO_RANKING_CHANNEL_ID` |
| Outros | `DATABASE_PATH`, `MAINTENANCE_OWNER_ID`, `DISCORD_CARGO_PALPITES_ID`, `EMOJIS_TIMES`, `LEAGUE_LOGO_URL`, `TICKET_TRANSCRIPT_BASE_URL`, `GOOGLE_SHEETS_*`, `GOOGLE_SERVICE_ACCOUNT_KEY_PATH` |

No dApp (Vercel): `BOT_API_URL` e `NEXT_PUBLIC_BOT_API_URL` (endereço do bot), `AUTH_SECRET` (sessão do painel).

Nunca coloque o `.env` no Git nem em canais do Discord.

## Deploy

**Bot (Square Cloud):** sempre pelo **Commit** do app existente, nunca criando um app novo.
- Atualização de código: zip com `dist/`, `web/`, `package.json`, `package-lock.json`, `squarecloud.app`. **Sem `data/`.**
- Troca completa (com banco): zip com tudo acima + `.env` + `data/`. O banco precisa estar consolidado (sem `-wal`/`-shm` soltos).
- Gere zips com `tar.exe -a` do Windows ou `npm run squarecloud:zip` (o `Compress-Archive` usa barra invertida e quebra no Linux).
- Os comandos novos se registram sozinhos ao reiniciar.
- Dependência `web-push` (notificações no celular): a Square Cloud instala pelo `package.json`. Sem ela, o bot funciona e só os avisos no celular ficam desligados.

**dApp (Vercel):** push na `main` publica sozinho.

**Idiomas do site (PT/EN):** o cookie `palpito.idioma` guarda a escolha (seletor no topo); sem cookie, vale o idioma do navegador. Páginas usam `idiomaAtual()` (servidor) ou `useIdioma()` (navegador), um dicionário `TEXTOS = { pt, en }` e `formatos(idioma)` para números e datas (`dapp/lib/i18n`). Textos que vêm do bot em português passam por `doBot()` / `conquista()` (`dapp/lib/i18n/bot.ts`); textos novos do bot que aparecem no site precisam de regra lá. O site de palpites tem dicionário próprio em `site-palpites/lib/textos.ts`. Cada entrada de `/novidades` leva o campo `en`.

**Depois de mudar comandos:** rode `node scripts/gerar-comandos-docs.js` para atualizar a lista em `/documentacao`.
**A cada atualização:** adicione uma entrada no topo de `dapp/lib/novidades.ts`.

## Backup e restauração

- Automático às 4h em `data/backups/` (14 cópias) e, se configurado, no canal de backup (`/equipe canais backup:`).
- Manual: `/equipe backup`.
- Restaurar: pare o bot (`/modo-manutencao ligar` ou parar o app), descompacte o `.db.gz`, renomeie para `palpites.db`,
  coloque em `data/` (apague `palpites.db-wal` e `palpites.db-shm` antigos) e suba.

## Testar localmente

**Antes de cada envio para a Square Cloud:** `node scripts/testar.js caminho/para/palpites.db`. O script copia o banco para uma
pasta temporária (o original não muda), simula cliques em todos os botões e menus da Central e das telas novas, confere os
limites do Discord e testa palpite, coringa, duelo, ligas, bolão, visuais, rei, divisões, copa, álbum, trocas, antifraude e as
rotas do site. Sai com código 1 se algo falhar. Precisa das dependências do bot instaladas e de um banco com pelo menos 8
pessoas que já palpitaram (use um backup de `data/backups`).

**Bot de teste (recomendado):** crie um segundo aplicativo no Discord Developer Portal e um servidor pequeno só para testes. Rode
o bot com um `.env` próprio (`DISCORD_TOKEN`, `DISCORD_CLIENT_ID` e `DISCORD_GUILD_ID` do servidor de teste e uma cópia do banco
em `DATABASE_PATH`). Assim cada mudança é testada no Discord de verdade antes de chegar à comunidade.

- `node` com as dependências do bot e variáveis falsas (`DISCORD_TOKEN=x`, `DISCORD_CLIENT_ID=x`, `API_FUTEBOL_KEY=x`)
  carrega os serviços e o servidor HTTP sem conectar ao Discord, contra uma **cópia** do banco.
- `dapp`: `npm run dev` com `BOT_API_URL` e `NEXT_PUBLIC_BOT_API_URL` apontando para o bot local.
- Nunca teste contra o banco de produção.
