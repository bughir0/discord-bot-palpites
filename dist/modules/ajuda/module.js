"use strict";
/**
 * /ajuda (membros) e /ajuda-staff (equipe): tutoriais com menu de temas.
 * Os números (pontos, multiplicadores, mínimos de CHZ) vêm da configuração atual,
 * então o texto acompanha o que a staff configurar.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.ajudaModule = void 0;
exports.temasMembro = temasMembro;
exports.temasStaff = temasStaff;
const discord_js_1 = require("discord.js");
const config_1 = require("../../config");
const configService_1 = require("../../services/configService");
const chz_store = require("../chz/store");
const chz_amount = require("../chz/amount");
const COR = 0x5b4b8a;
function siteLink(sufixo = '') {
    return config_1.env.publicSiteUrl ? `[site do Palpito](${config_1.env.publicSiteUrl}/palpites${sufixo})` : 'site do Palpito (peça o link à equipe)';
}
function numeros(guildId) {
    const cfg = configService_1.configService.getOrCreate(guildId);
    const mult = configService_1.configService.getApostaMultipliers(cfg);
    let chz = null;
    try {
        const c = chz_store.getConfig();
        chz = {
            ativo: Boolean(c.enabled),
            min: chz_amount.formatChzLabel(c.bet_min_wei),
            max: chz_amount.formatChzLabel(c.bet_max_wei),
            minDeposito: chz_amount.formatChzLabel(c.min_deposit_wei),
            minSaque: chz_amount.formatChzLabel(c.withdraw_min_wei),
            exato: c.mult_exato,
            vencedor: c.mult_vencedor,
        };
    }
    catch {
        chz = null;
    }
    return { exato: cfg.pontos_exato, vencedor: cfg.pontos_vencedor, mExato: mult.exato, mVencedor: mult.vencedor, chz };
}
/* ------------------------------------------------------------------ membros */
function temasMembro(guildId) {
    const n = numeros(guildId);
    const aquiChz = require("../../services/liga").chzNoDiscord(guildId);
    const chz = aquiChz ? n.chz : null;
    return [
        {
            id: 'inicio',
            emoji: '👋',
            titulo: 'Começando',
            resumo: 'O que dá para fazer no Palpito',
            texto: [
                'O Palpito é o bot de palpites do Brasileirão do servidor. A cada rodada ele publica os jogos e você crava o placar antes do apito.',
                '',
                '**O que dá para fazer**',
                aquiChz ? '⚽ Palpitar nos jogos (grátis, com Pimentinhas ou com CHZ/Fan Token)' : '⚽ Palpitar nos jogos (grátis ou com Pimentinhas)',
                '🏆 Subir no ranking da rodada e da temporada',
                '🛍️ Trocar pontos na loja · 🎟️ Jogar o bingo · 🎮 Participar de quizzes e eventos',
                '🎮 **Sem comandos:** procure a mensagem **Central do Palpito** no servidor e use os botões.',
                '📊 Ver quem mais participa com `/estatisticas` · 👤 Seu perfil e conquistas com `/perfil`',
                '🤝 Criar um bolão com amigos (`/liga`) · ⚔️ Desafiar alguém (`/duelo`)',
                '🗓️ Cumprir as missões da semana (`/missoes`) · 🃏 Escolher o jogo coringa (`/coringa`)',
                '',
                `Também dá para palpitar pelo ${siteLink()}, com a mesma conta do Discord.`,
                '',
                'Escolha um tema no menu abaixo para ver o passo a passo.',
            ],
        },
        {
            id: 'palpites',
            emoji: '⚽',
            titulo: 'Como palpitar',
            resumo: 'Os três botões da rodada, passo a passo',
            texto: [
                aquiChz ? 'Na mensagem **PALPITES — Nª RODADA** há três botões. O placar que você crava vale para os três.' : 'Na mensagem **PALPITES — Nª RODADA** há dois botões. O placar que você crava vale para os dois.',
                '',
                aquiChz ? '**1.** Toque no modo: 💰 **Palpito CHZ/Fan Token**, 🌶️ **Palpito Pimentinhas** ou ⚽ **Palpito Grátis**.' : '**1.** Toque no modo: 🌶️ **Palpito Pimentinhas** ou ⚽ **Palpito Grátis**.',
                '**2.** Escolha o jogo na lista (só você vê a resposta).',
                '**3.** Digite os gols de cada time e confirme.',
                '',
                '**Prazo:** cada jogo fecha no horário do apito. Se a CBF remarcar o jogo, o bot ajusta o horário sozinho.',
                '**Editar:** toque em ⚽ Palpito Grátis de novo e escolha o jogo com ✏️, ou use **Meus palpites → Editar**. Com aposta paga no jogo, o placar fica travado.',
                '',
                '**Comandos:** `/palpite` (grátis) · `/pimentinhas` · `/chz apostar` · `/meus-palpites` · `/ranking`.',
                'Nos comandos, comece a digitar o nome de um time no campo **jogo**.',
            ],
        },
        {
            id: 'pontos',
            emoji: '🎯',
            titulo: 'Pontuação',
            resumo: 'Quanto vale cada acerto',
            texto: [
                '**⚽ Palpito Grátis**',
                `🎯 Placar exato: **${n.exato} pts** · ✅ Vencedor ou empate: **${n.vencedor} pt**`,
                '',
                '**🌶️ Palpito Pimentinhas** (você coloca pontos da sua carteira)',
                `🎯 Exato devolve **${n.mExato}×** · ✅ Vencedor devolve **${n.mVencedor}×** · ❌ Erro perde o que colocou`,
                `_Ex.: 10 pimentinhas num 2×1 certo viram ${10 * n.mExato}; acertando só o vencedor, ${10 * n.mVencedor}._`,
                '',
                chz ? `**💰 Palpito CHZ/Fan Token**\n🎯 Exato paga **${chz.exato}×** · ✅ Vencedor paga **${chz.vencedor}×** · aposta de **${chz.min}** a **${chz.max}**` : '',
                '',
                '**Jogo adiado ou cancelado:** as apostas daquele jogo voltam automaticamente para você.',
                'Os resultados são conferidos sozinhos e publicados no canal de resultados quando a rodada termina.',
            ].filter((l) => l !== null),
        },
        {
            id: 'chz',
            emoji: '💰',
            titulo: 'CHZ/Fan Token',
            resumo: 'Verificar carteira, depositar, apostar e sacar',
            texto: [
                chz && !chz.ativo ? '⚠️ _As apostas em CHZ estão desativadas no momento._\n' : '',
                '**1. Verifique sua carteira (uma vez só)**',
                `Abra o ${siteLink('?aba=carteira')}, entre com o Discord, vá em **Minha carteira**, conecte a MetaMask e assine a mensagem. A assinatura **não move fundos**.`,
                '',
                '**2. Deposite**',
                `No painel CHZ, toque em **Depositar** e envie CHZ **da carteira verificada** para o endereço mostrado${chz ? ` (mínimo ${chz.minDeposito})` : ''}. O saldo cai em poucos minutos; para acelerar, use **Confirmar depósito** com o hash da transação.`,
                '',
                '**3. Aposte** com o botão 💰 da rodada, **Apostar num jogo** no painel ou `/chz apostar`.',
                '',
                `**4. Saque** no botão **Sacar** do painel ou \`/chz sacar\`${chz ? ` (mínimo ${chz.minSaque})` : ''}. A equipe paga na sua carteira verificada e avisa por DM.`,
                '',
                '⚠️ **Não envie de corretora nem do app Socios.** O bot identifica o depósito pela carteira de origem; de lá ele não sabe que é seu.',
                '🔐 Ninguém da equipe vai pedir sua senha ou frase de recuperação. Nunca.',
            ],
        },
        {
            id: 'loja',
            emoji: '🛍️',
            titulo: 'Pontos e loja',
            resumo: 'Saldo, transferência, loja e temporada',
            texto: [
                'Você ganha pontos acertando palpites, em quizzes, eventos e no bingo.',
                '',
                '`/meus-pontos` mostra seu saldo · `/rank-pontos` mostra o ranking',
                '`/enviar-pontos` transfere para outro membro',
                '`/loja abrir` mostra os itens: escolha, confirme e guarde o **código da compra**. Se o item for um cargo e a entrega falhar, os pontos voltam sozinhos.',
                '`/season-pontos` mostra suas temporadas: a cada 6 meses os pontos zeram e começa uma nova.',
            ],
        },
        {
            id: 'bingo',
            emoji: '🎟️',
            titulo: 'Bingo',
            resumo: 'Fichas e sorteio automático',
            texto: [
                'Quando há um bingo aberto, a mensagem dele tem botões para **comprar fichas** (número escolhido ou aleatório) e ver **Minhas fichas**.',
                'Cada ficha custa pontos. O sorteio é **automático** no horário marcado, e o ganhador recebe o prêmio no saldo.',
                '`/bingo ver` mostra o bingo aberto · `/bingo minhas-fichas` mostra as suas.',
                'Se a equipe cancelar o bingo, o valor das fichas é devolvido.',
            ],
        },
        {
            id: 'eventos',
            emoji: '🎮',
            titulo: 'Quiz e eventos',
            resumo: 'Como participar e ganhar pontos',
            texto: [
                '**Quiz:** cada pergunta aparece com botões A, B, C… Clique antes do tempo acabar; só a primeira resposta vale. No fim sai o ranking e a equipe distribui os pontos.',
                '',
                '**Eventos (dinâmicas):** toque em **Participar** na mensagem do evento. Mandar mensagens no canal do evento também conta. Se sair da dinâmica, só volta pelo botão.',
                '`/evento participacao` mostra em quantos eventos você já participou.',
            ],
        },
        {
            id: 'comunidade',
            emoji: '🤝',
            titulo: 'Perfil, ligas e duelos',
            resumo: 'Conquistas, sequência, bolão com amigos e lembretes',
            texto: [
                '**👤 `/perfil`** mostra seus pontos, sequência de dias, palpites, eventos e conquistas. `/conquistas` mostra quanto falta para cada uma.',
                '**🔥 Sequência:** cada dia em que você palpita, vai a um evento, joga quiz, bingo ou relâmpago conta. Não deixe passar um dia.',
                '',
                '**🤝 Ligas privadas:** `/liga criar` gera um código; seus amigos entram com `/liga entrar`. O ranking da liga usa os mesmos palpites de sempre.',
                '**⚔️ Duelos:** `/duelo desafiar` aposta pontos contra uma pessoa na rodada aberta. Quem fizer mais pontos de palpite leva tudo; empate devolve.',
                '**⚡ Relâmpago:** durante os jogos a staff solta perguntas rápidas com botões. Acertou, ganhou pontos.',
                '**📊 `/tendencia`** mostra o que a comunidade está palpitando em cada jogo.',
                '',
                '**🗓️ `/missoes`:** três missões por semana (renovam na segunda). Cumpriu, resgata os pontos; fazendo as três, ganha um bônus.',
                '**🃏 `/coringa`:** escolha um jogo da rodada antes de começar. O que seu palpite render nele entra de novo na carteira.',
                '**🏆 `/bolao-temporada`:** campeão, 4 rebaixados e artilheiro, palpitados antes da temporada. Paga no fim do campeonato.',
                '**🏟️ `/meu-time` e `/torcidas`:** escolha seu time e veja qual torcida da comunidade palpita melhor.',
                '**🤝 `/indicacao`:** entrou por convite? Diga quem te chamou. Quando você palpitar em 3 rodadas, os dois ganham pontos.',
                '',
                '**🔔 Lembretes:** `/preferencias lembretes:True` manda uma DM até 3h antes de um jogo que você esqueceu de palpitar.',
                `**🌐 Página no site:** \`/preferencias perfil-no-site:True\` cria seu perfil público, com gráfico e imagem para compartilhar.`,
            ],
        },
        {
            id: 'competicoes',
            emoji: '🏆',
            titulo: 'Divisões, copa, álbum e visuais',
            resumo: 'Rei da rodada, séries do mês, mata-mata, figurinhas e estilo',
            texto: [
                '**👑 Rei da rodada:** quem fizer mais pontos de palpite na rodada ganha coroa nos rankings, título, prêmio e cargo até a rodada seguinte.',
                '**🏟️ `/divisao`:** Série A, B e C do mês. No fim do mês, os 3 primeiros sobem, os 3 últimos caem e o campeão de cada série ganha pontos.',
                '**🏆 `/copa ver`:** mata-mata entre membros. Inscreva-se quando a equipe abrir; em cada fase passa quem fizer mais pontos na rodada.',
                '',
                '**📒 `/album`:** 3 figurinhas por time e 5 especiais. Pacotes por jogar a rodada (5+ palpites), completar as missões e liberar conquistas, ou comprados. Troque repetidas; time completo dá +25 pts e o álbum completo +500.',
                '**🎨 `/visuais`:** títulos, molduras, selos e cores do nome. Comprou, é seu para sempre.',
                '',
                '**📊 `/meus-numeros`** (em quais times você acerta mais) · **🆚 `/comparar`** (cara a cara com alguém) · **📼 `/retrospectiva`** (seus melhores momentos da temporada).',
                '**⚽ Palpitar sem comando:** na Central do Palpito, toque em **Palpitar**, escolha o jogo e digite o placar.',
            ],
        },
        {
            id: 'suporte',
            emoji: '🎫',
            titulo: 'Atendimento',
            resumo: 'Como abrir um ticket',
            texto: [
                'No painel de **Central de Atendimento**, escolha o assunto e responda às perguntas. O bot cria um canal privado só para você e a equipe.',
                'Quando o assunto for resolvido, o ticket é fechado e você recebe o histórico por DM (se a equipe tiver ativado).',
                '',
                'Use o atendimento para: depósito de CHZ que não caiu, saque, compra da loja, dúvidas de pontuação.',
            ],
        },
    ];
}
/* ------------------------------------------------------------------ staff */
function temasStaff(guildId) {
    const n = numeros(guildId);
    return [
        {
            id: 'rodadas',
            emoji: '🗓️',
            titulo: 'Rodadas e resultados',
            resumo: 'Abrir, fechar, reabrir e conferir',
            texto: [
                '**Rotina normal (automática)**',
                '• `/config auto-abrir-rodada` liga a abertura sozinha (8h, 14h e 20h).',
                '• De hora em hora o bot atualiza data e status dos jogos: jogo remarcado fecha no horário certo.',
                '• A cada 30 min confere resultados; quando a rodada termina, publica no canal de resultados.',
                '',
                '**Comandos**',
                '`/abrir-rodada [rodada]` abre a rodada vigente · `/reenviar-rodada` republica a mensagem',
                '`/fechar-rodada` encerra palpites · `/resultado` força a conferência agora',
                '`/reabrir-rodada rodada [forcar]` reabre. Com **forcar**, os prêmios são estornados e apurados de novo (bloqueado se já houver CHZ liquidado).',
                '',
                '**Jogo adiado/cancelado:** é anulado sozinho e as apostas (Pimentinhas e CHZ) voltam para os membros. Para devolver CHZ manualmente: `/chz admin reembolsar jogo:`.',
                '',
                `**Pontuação atual:** exato ${n.exato} · vencedor ${n.vencedor} · Pimentinhas ${n.mExato}×/${n.mVencedor}× (ajuste em \`/config pontuacao\` e \`/config pimentinhas\`).`,
            ],
        },
        {
            id: 'chz',
            emoji: '💰',
            titulo: 'CHZ (manual da equipe)',
            resumo: 'Depósitos, saques, ajustes e segurança',
            texto: [
                '**Quem pode:** só **Administrador** ou cargos em `CHZ_ADMIN_ROLE_IDS`. Ninguém ajusta o próprio saldo nem paga o próprio saque.',
                '',
                '**Saques:** `/chz admin saques` mostra a fila. Pague na carteira de destino e marque com `/chz admin pagar id hash` (ou recuse com `recusar`, que devolve o saldo).',
                '**Depósito que não caiu:** veja `/chz admin depositos status:orphan`. Confirme com o membro pelo ticket e credite com `/chz admin creditar hash membro`.',
                '**Solvência:** `/chz admin ver` compara a carteira on-chain com o que o bot deve.',
                '',
                '**Carteiras:** só carteiras **verificadas por assinatura** recebem depósito e saque. Se alguém diz que "registrou e não caiu", peça para verificar no site (`/minhas-wallets` mostra o status).',
                '',
                '**Rede errada:** se o RPC não for da rede configurada, o bot pausa créditos e avisa no log. Confira `CHZ_NETWORK` e `CHZ_RPC_URL`.',
                '⚠️ Nunca peça chave privada ou frase de recuperação de membro.',
            ],
        },
        {
            id: 'eventos',
            emoji: '🎮',
            titulo: 'Eventos e quiz',
            resumo: 'Do início à distribuição de pontos',
            texto: [
                '**Evento:** no canal da dinâmica, `/evento iniciar nome`. Membros entram pelo botão ou mandando mensagem.',
                '`/evento finalizar` marca quem só mandou mensagem, espera 20s, publica o resumo e paga a participação automática.',
                'Pontos extras: botão **Adicionar pontos** em `/evento detalhes`. Cada evento só pode ser pago **uma vez**; para alguém específico use `/adicionar-pontos`.',
                '`/evento analise` e `/evento exportar` mostram o histórico do mês.',
                '',
                '**Quiz:** os quizzes são criados no painel web. No Discord: `/quiz list` (vê os IDs), `/quiz start quiz_id [canal]`, `/quiz stop` (no canal do quiz).',
                'No fim aparece **Distribuir pontos**: informe pontos do top 3 e dos demais. Só um admin consegue distribuir, e o botão continua valendo depois de reiniciar o bot.',
            ],
        },
        {
            id: 'bingo',
            emoji: '🎟️',
            titulo: 'Bingo',
            resumo: 'Abrir, preço x prêmio, cancelar',
            texto: [
                '`/bingo iniciar periodo preco [fichas] [premio]` abre um bingo semanal (domingo 20h) ou mensal (último dia, 20h). Só um bingo aberto por vez no servidor.',
                '**Atenção à conta:** o prêmio não depende de quantas fichas foram vendidas. Ex.: preço 10 × 200 fichas = 2.000 arrecadados; prêmio de 2.500 cria 500 pontos novos.',
                'O sorteio é automático. `/bingo cancelar` pede confirmação e devolve as fichas.',
            ],
        },
        {
            id: 'tickets',
            emoji: '🎫',
            titulo: 'Tickets: configurar',
            resumo: 'Ordem de configuração do atendimento',
            texto: [
                '**Primeira configuração, nesta ordem:**',
                '1. `/ticket config categoria` (onde os tickets abertos ficam)',
                '2. `/ticket config cargo-suporte acao:adicionar cargo:`',
                '3. `/ticket config canal-logs` (e `canal-transcript` se quiser separado)',
                '4. `/ticket tipo adicionar nome emoji descricao` para cada assunto',
                '5. `/ticket tipo pergunta-adicionar id pergunta` (até 5 por assunto)',
                '6. `/ticket setup canal:` publica o painel',
                '',
                '**Dia a dia:** `/ticket assumir`, `/ticket fechar motivo`, `/ticket adicionar membro`, `/ticket lista`, `/ticket stats`.',
                '`/ticket config auto-fechar horas aviso`: **horas** sem resposta até o aviso; **aviso** é o tempo extra até fechar.',
                'Se um canal de ticket for apagado à mão, o bot libera o membro sozinho.',
            ],
        },
        {
            id: 'loja',
            emoji: '🛍️',
            titulo: 'Loja e pontos',
            resumo: 'Itens, estoque e entregas',
            texto: [
                '`/loja item-adicionar` cria um item (entrega por cargo, DM ou ticket) · `/setup-loja` publica o botão da loja.',
                '`/loja estoque-definir|adicionar|remover` ajusta estoque (remover demais zera; -1 significa infinito).',
                '`/loja compras-pendentes` e `/loja compra-entregar codigo` para entregas manuais.',
                '',
                '`/adicionar-pontos`, `/remover-pontos`, `/adicionar-pontos-multiplos`, `/adicionar-pontos-cargo`: tudo fica no extrato.',
                '`/season-resetar` (Administrador) zera todas as carteiras e abre nova temporada. `/config season` liga/desliga o reset automático sem zerar nada.',
            ],
        },
        {
            id: 'comunidade',
            emoji: '🤝',
            titulo: 'Comunidade',
            resumo: 'Relâmpago, resumo semanal e bônus de sequência',
            texto: [
                '**⚡ `/relampago`** solta uma pergunta com botões (ex.: "Sai gol antes dos 30?"). Fecha sozinho no tempo escolhido; depois a staff escolhe a resposta certa no menu e o bot paga quem acertou.',
                '',
                '**🗞️ Resumo semanal:** `/comunidade-config canal-resumo` define o canal. Sai toda segunda às 12h: quem mais somou pontos, maior zebra, placar raro e conquistas novas. `resumo-agora` mostra uma prévia.',
                '**🔥 Bônus de sequência:** `/comunidade-config bonus-sequencia pontos:10` paga a cada 7 dias seguidos de participação (desligado por padrão).',
                '',
                'Duelos são acertados sozinhos quando a rodada termina. Desafios não aceitos expiram quando a rodada fecha.',
                '',
                '**🌐 Palpito em vários servidores:** todos jogam a mesma liga. Em cada servidor, `/servidor canais` define onde a rodada aparece (e resultados, anúncios e gols ao vivo); `/servidor cargos` define o cargo marcado na rodada e o do Rei da rodada; `/servidor publicar-rodada` publica a rodada aberta na hora.',
                '**👑 `/dono`** (só o dono do bot): lista todos os servidores onde o Palpito está e escolhe o **servidor oficial** (dono da liga) e o **servidor do CHZ**. Trocar o oficial leva as rodadas e as regras da liga junto; o antigo vira parceiro.',
                '**🤝 Parceiros:** eventos, quiz, relâmpago e bingo com prêmio só dão pontos da liga em servidores parceiros. A equipe do servidor oficial aprova com `/parceiros adicionar` (veja todos com `/parceiros lista`).',
                '**🎮 `/setup-painel`** publica a Central do Palpito: botões e menus para tudo (perfil, missões, coringa, duelo, ligas, bolão, time, lembretes, indicação). Fixe a mensagem.',
                '**⚙️ `/equipe`:** canal da equipe (relatório mensal no dia 1 e alertas), canal de backup (arquivo do banco todo dia às 4h; deixe **privado**), canal de avisos ao vivo (gols), prêmios de missão e indicação, coringa, bônus de zebra e cargo por time. `/equipe backup` faz um backup na hora.',
                '**💰 `/economia`** mostra de onde os pontos vêm e para onde vão · **📋 `/relatorio-mes`** mostra crescimento e retenção.',
                '**🏆 Bolão da temporada:** `/bolao-temporada abrir`, depois `fechar` quando o campeonato começar, e `resultado` no fim (paga sozinho).',
                'Relâmpago e anúncios também podem ser feitos pelo site, na página **/equipe** (login da equipe).',
                '',
                '**⚙️ `/config-jogos`:** cargo e prêmio do Rei da rodada, tamanho e prêmios das divisões, preço do pacote do álbum, loja de visuais (abrir, fechar, `cor-adicionar` para vender cargos de cor) e antifraude (idade mínima de conta para duelo, duelos por dupla e alerta de transferência).',
                '**🏆 Copa:** `/copa criar` abre inscrições e anuncia no canal escolhido; `/copa iniciar` sorteia o chaveamento; as fases avançam sozinhas quando cada rodada termina e o campeão recebe o prêmio. `/copa cancelar` encerra sem prêmio.',
                'Rei da rodada e fechamento das divisões são anunciados no canal do resumo semanal.',
            ],
        },
        {
            id: 'manutencao',
            emoji: '🔧',
            titulo: 'Manutenção e deploy',
            resumo: 'Atualizar o bot com segurança',
            texto: [
                '**Atualizar o código:** envie só o código (pastas `dist`, `web` e os arquivos `package*.json`, `squarecloud.app`). **Nunca** envie a pasta `data/`: ela substituiria o banco de produção.',
                'Os comandos novos são registrados sozinhos ao iniciar.',
                '',
                '**Variáveis importantes:** `PUBLIC_SITE_URL` (site e links), `DISCORD_GUILD_ID`, `CHZ_ADMIN_ROLE_IDS`, `BOT_API_KEY` (API do quiz para sistemas externos), `MAINTENANCE_OWNER_ID`.',
                '',
                '`/modo-manutencao ligar` pausa comandos, botões e automações (só o dono do bot).',
                'Login do Discord no site: o endereço `<PUBLIC_SITE_URL>/palpites` precisa estar em **OAuth2 → Redirects** no Developer Portal.',
            ],
        },
    ];
}
/* ------------------------------------------------------------------ resposta */
function montar(tipo, guildId, temaId) {
    // CHZ só existe no servidor do CHZ: nos outros, o tema nem aparece.
    // Membros só veem o tema com CHZ no Discord; a equipe do servidor do CHZ mantém o tema (saques continuam).
    const L = require("../../services/liga");
    const aquiChz = tipo === 'staff' ? L.ehChz(guildId) : L.chzNoDiscord(guildId);
    const temas = (tipo === 'staff' ? temasStaff(guildId) : temasMembro(guildId)).filter((t) => aquiChz || t.id !== 'chz');
    const tema = temas.find((t) => t.id === temaId) ?? temas[0];
    const embed = new discord_js_1.EmbedBuilder()
        .setColor(COR)
        .setTitle(`${tema.emoji} ${tema.titulo}`)
        .setDescription(tema.texto.filter((l) => l !== '' || true).join('\n').replace(/\n{3,}/g, '\n\n').slice(0, 4000))
        .setFooter({ text: tipo === 'staff' ? 'Ajuda da equipe · troque o tema no menu' : 'Palpito · troque o tema no menu abaixo' });
    const menu = new discord_js_1.StringSelectMenuBuilder()
        .setCustomId(`ajuda:${tipo === 'staff' ? 's' : 'm'}`)
        .setPlaceholder('Escolha outro tema')
        .addOptions(temas.map((t) => new discord_js_1.StringSelectMenuOptionBuilder()
        .setLabel(t.titulo)
        .setDescription(t.resumo.slice(0, 100))
        .setValue(t.id)
        .setEmoji(t.emoji)
        .setDefault(t.id === tema.id)));
    const links = [new discord_js_1.ButtonBuilder().setStyle(discord_js_1.ButtonStyle.Link).setLabel('Servidor oficial do Palpito').setEmoji('🏟️').setURL(config_1.env.servidorOficialUrl)];
    if (config_1.env.publicSiteUrl)
        links.push(new discord_js_1.ButtonBuilder().setStyle(discord_js_1.ButtonStyle.Link).setLabel('Documentação').setURL(`${config_1.env.publicSiteUrl}/documentacao`));
    return { embeds: [embed], components: [new discord_js_1.ActionRowBuilder().addComponents(menu), new discord_js_1.ActionRowBuilder().addComponents(...links)] };
}
function ehStaff(member) {
    const perms = member?.permissions;
    if (!perms || typeof perms === 'string')
        return false;
    return perms.has(discord_js_1.PermissionFlagsBits.ManageGuild) || perms.has(discord_js_1.PermissionFlagsBits.Administrator);
}
const ajudaCommand = {
    data: new discord_js_1.SlashCommandBuilder()
        .setName('ajuda')
        .setDescription('Como usar o Palpito: palpites, pontuação, CHZ, loja, bingo e mais')
        .addStringOption((o) => o.setName('tema').setDescription('Ir direto para um tema').addChoices({ name: 'Como palpitar', value: 'palpites' }, { name: 'Pontuação', value: 'pontos' }, { name: 'CHZ/Fan Token', value: 'chz' }, { name: 'Pontos e loja', value: 'loja' }, { name: 'Bingo', value: 'bingo' }, { name: 'Quiz e eventos', value: 'eventos' }, { name: 'Atendimento', value: 'suporte' })),
    execute: async (interaction) => {
        await interaction.reply({ ...montar('membro', interaction.guildId, interaction.options.getString('tema')), flags: discord_js_1.MessageFlags.Ephemeral });
    },
};
const ajudaStaffCommand = {
    data: new discord_js_1.SlashCommandBuilder()
        .setName('ajuda-staff')
        .setDescription('Manual da equipe: rodadas, CHZ, eventos, bingo, tickets, loja e deploy')
        .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.ManageGuild),
    execute: async (interaction) => {
        if (!ehStaff(interaction.member)) {
            await interaction.reply({ content: '❌ Esta ajuda é só para a equipe. Use `/ajuda`.', flags: discord_js_1.MessageFlags.Ephemeral });
            return;
        }
        await interaction.reply({ ...montar('staff', interaction.guildId, null), flags: discord_js_1.MessageFlags.Ephemeral });
    },
};
exports.ajudaModule = {
    id: 'ajuda',
    label: 'Ajuda e tutoriais',
    commands: [ajudaCommand, ajudaStaffCommand],
    handleInteraction: async (interaction) => {
        if (!interaction.isStringSelectMenu() || !interaction.customId.startsWith('ajuda:'))
            return false;
        const tipo = interaction.customId === 'ajuda:s' ? 'staff' : 'membro';
        if (tipo === 'staff' && !ehStaff(interaction.member)) {
            await interaction.reply({ content: '❌ Esta ajuda é só para a equipe.', flags: discord_js_1.MessageFlags.Ephemeral });
            return true;
        }
        await interaction.update(montar(tipo, interaction.guildId, interaction.values[0]));
        return true;
    },
};
