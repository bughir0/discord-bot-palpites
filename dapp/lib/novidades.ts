/**
 * Notas de atualização do Palpito (página /novidades).
 * A cada atualização publicada, adicione uma entrada NO TOPO desta lista.
 * `comando` aparece em destaque (ex.: "/perfil"); `equipe: true` vai para a parte "Para a equipe".
 * Toda entrada nova DEVE trazer `en` (versão em inglês): título, resumo e os itens na MESMA ordem
 * dos itens em português (o `comando` e o `equipe` vêm do item em português). Sem `en`, quem usa
 * o site em inglês vê o texto em português.
 */
export type ItemNovidade = { titulo: string; texto: string; comando?: string; equipe?: boolean };
export type TextoIngles = { titulo: string; resumo: string; itens: { titulo: string; texto: string }[] };
export type Atualizacao = { data: string; titulo: string; resumo: string; itens: ItemNovidade[]; en?: TextoIngles };

export const ATUALIZACOES: Atualizacao[] = [
  {
    data: "2026-12-01",
    titulo: "Palpito CHZ/Fan Token agora é só no site",
    resumo: "Tudo do CHZ saiu do Discord e foi para o site de palpites: apostar, depositar, ver saldo e histórico e sacar.",
    itens: [
      { titulo: "Conta CHZ no site", texto: "Nova área no site de palpites com saldo, endereço de depósito, confirmação pelo hash da transação, pedido de saque e histórico de apostas, depósitos e saques." },
      { titulo: "Apostar em CHZ só pelo site", texto: "Escolha a aba CHZ/Fan Token nos jogos do site. O placar continua valendo para os três modos." },
      { titulo: "Discord sem CHZ para os membros", texto: "A mensagem da rodada, a Central e o /ajuda mostram só o Palpito Grátis e o Palpito Pimentinhas. Os comandos de CHZ levam para o site." },
      { titulo: "Nada muda no seu saldo", texto: "Saldo, apostas em aberto e saques na fila continuam os mesmos." },
      { equipe: true, comando: "/chz admin saques", titulo: "Saques continuam com a equipe no Discord", texto: "O pedido feito no site chega no canal de logs do CHZ com os botões de pagar e recusar, como antes. O /chz painel agora mostra o link da Conta CHZ." },
    ],
    en: {
      titulo: "Palpito CHZ/Fan Token is now site only",
      resumo: "Everything CHZ moved from Discord to the predictions site: betting, deposits, balance and history, and withdrawals.",
      itens: [
        { titulo: "CHZ account on the site", texto: "A new area on the predictions site with your balance, the deposit address, confirmation by transaction hash, withdrawal requests and the history of bets, deposits and withdrawals." },
        { titulo: "CHZ bets only on the site", texto: "Pick the CHZ/Fan Token tab in the site's games. The score you predict still counts for all three modes." },
        { titulo: "No CHZ on Discord for members", texto: "The round message, the Hub and /ajuda show only Free and Pimentinhas. The CHZ commands point to the site." },
        { titulo: "Nothing changes in your balance", texto: "Your balance, open bets and queued withdrawals stay the same." },
        { titulo: "Withdrawals stay with the staff on Discord", texto: "A request made on the site reaches the CHZ log channel with the pay and reject buttons, as before. /chz painel now shows the CHZ account link." },
      ],
    },
  },
  {
    data: "2026-11-30",
    titulo: "Palpito em qualquer servidor",
    resumo: "O bot ficou público: qualquer servidor pode adicionar o Palpito e jogar a mesma liga.",
    itens: [
      { titulo: "Uma liga, vários servidores", texto: "Todos os servidores jogam a mesma rodada, com os mesmos pontos, ranking, divisões, copa e álbum." },
      { comando: "/ranking", titulo: "Ranking do seu servidor", texto: "Escolha \"Só deste servidor\" para ver só quem é da sua comunidade." },
      { titulo: "Adicionar ao seu servidor", texto: "Botão na página inicial do site. O bot se apresenta e explica o passo a passo ao entrar." },
      { titulo: "Servidor oficial do Palpito", texto: "Suporte, novidades e a liga num lugar só: discord.gg/J58UZEQcx2. O link também está no /ajuda, na Central e no rodapé do site." },
      { titulo: "Palpite pelo site para todos", texto: "Qualquer conta do Discord com 7 dias ou mais palpita pelo site no Grátis e no Pimentinhas." },
      { equipe: true, comando: "/servidor", titulo: "Configurar cada servidor", texto: "Canais da rodada, resultados, anúncios e gols ao vivo, cargo da rodada e do Rei da rodada, e publicar a rodada na hora." },
      { equipe: true, comando: "/dono", titulo: "Servidor oficial e do CHZ por comando", texto: "O dono do bot vê todos os servidores e escolhe o oficial da liga e o do CHZ num menu, sem mexer em arquivo de configuração." },
      { equipe: true, comando: "/parceiros", titulo: "Servidores parceiros", texto: "Só servidores aprovados pela equipe oficial dão pontos da liga com eventos, quiz, relâmpago e bingo. CHZ, prêmios, copa e regras ficam no servidor oficial." },
    ],
    en: {
      titulo: "Palpito on any server",
      resumo: "The bot is now public: any server can add Palpito and play the same league.",
      itens: [
        { titulo: "One league, many servers", texto: "Every server plays the same round, with the same points, leaderboard, divisions, cup and album." },
        { titulo: "Your server's leaderboard", texto: "Pick \"Só deste servidor\" to see only the members of your community." },
        { titulo: "Add to your server", texto: "A button on the site's home page. The bot introduces itself and explains the setup when it joins." },
        { titulo: "The official Palpito server", texto: "Support, news and the league in one place: discord.gg/J58UZEQcx2. The link is also in /ajuda, the Hub and the site footer." },
        { titulo: "Predict on the site for everyone", texto: "Any Discord account that is at least 7 days old can predict on the site in Free and Pimentinhas." },
        { titulo: "Set up each server", texto: "Channels for the round, results, announcements and live goals, the round and Round King roles, and posting the round right away." },
        { titulo: "Official and CHZ servers by command", texto: "The bot owner sees every server and picks the league's official server and the CHZ server from a menu, with no config file to edit." },
        { titulo: "Partner servers", texto: "Only servers approved by the official staff award league points from events, quizzes, flash predictions and bingo. CHZ, prizes, the cup and the rules stay on the official server." },
      ],
    },
  },
  {
    data: "2026-11-30",
    titulo: "Site em português e inglês",
    resumo: "Escolha PT ou EN no topo de qualquer página.",
    itens: [
      { titulo: "Seletor de idioma", texto: "PT | EN no topo do site e do site de palpites. A escolha fica salva no seu navegador; na primeira visita, o site segue o idioma do navegador." },
      { titulo: "Tudo traduzido", texto: "Início, rodada ao vivo, estatísticas, hall da fama, agenda, divisões, copa, ligas, comparação, perfis, novidades e documentação, com números e datas no formato de cada idioma." },
      { titulo: "Imagens em inglês", texto: "O cartão do perfil e a retrospectiva para compartilhar também saem em inglês." },
      { titulo: "Avisos no celular no topo", texto: "O sino para ligar os avisos agora aparece no site de palpites para quem entrou com o Discord." },
    ],
    en: {
      titulo: "The site in Portuguese and English",
      resumo: "Pick PT or EN at the top of any page.",
      itens: [
        { titulo: "Language switcher", texto: "PT | EN at the top of the site and the prediction page. Your choice is saved in your browser; on the first visit, the site follows your browser's language." },
        { titulo: "Everything translated", texto: "Home, live round, stats, hall of fame, schedule, divisions, cup, leagues, compare, profiles, what's new and docs, with numbers and dates in each language's format." },
        { titulo: "Images in English", texto: "The profile card and the season recap image can be shared in English too." },
        { titulo: "Phone alerts in the header", texto: "The bell to turn on phone alerts now shows up on the prediction page once you sign in with Discord." },
      ],
    },
  },
  {
    data: "2026-11-30",
    titulo: "Site com animações",
    resumo: "As páginas da comunidade ganharam movimento e pararam de aparecer fora do ar no primeiro acesso.",
    itens: [
      { titulo: "Luz do estádio", texto: "Ao abrir cada página, o refletor acende e o título aparece saindo do escuro." },
      { titulo: "Números que contam", texto: "Pontos, placares e números do perfil contam até o valor quando aparecem na tela." },
      { titulo: "Rankings e pódios em movimento", texto: "Tabelas das divisões e das ligas chegam em cascata, o pódio do hall da fama sobe do chão e as barras crescem." },
      { titulo: "Copa ao vivo", texto: "As fases chegam da esquerda para a direita e a parcial da rodada tem um ponto pulsando." },
      { titulo: "Sem tela de fora do ar à toa", texto: "Quando o bot demora a responder, o site tenta de novo na próxima visita em vez de guardar o erro." },
    ],
    en: {
      titulo: "A site with animations",
      resumo: "The community pages now move, and they no longer show up as offline on the first visit.",
      itens: [
        { titulo: "Stadium lights", texto: "When each page opens, the floodlight switches on and the title emerges from the dark." },
        { titulo: "Numbers that count up", texto: "Points, scores and profile numbers count up to their value as they appear on screen." },
        { titulo: "Rankings and podiums in motion", texto: "Division and league tables cascade in, the Hall of fame podium rises from the ground and the bars grow." },
        { titulo: "Live Server Cup", texto: "The stages slide in from left to right and the live round score has a pulsing dot." },
        { titulo: "No more needless offline screens", texto: "When the bot is slow to respond, the site tries again on the next visit instead of holding on to the error." },
      ],
    },
  },
  {
    data: "2026-11-30",
    titulo: "Divisões, copa, álbum de figurinhas e loja de visuais",
    resumo: "Palpitar pela Central, novas competições, coleção de figurinhas e jeitos de mostrar seu estilo.",
    itens: [
      { titulo: "Palpitar pela Central", texto: "Toque em Palpitar, escolha o jogo e digite o placar. Dá para apostar Pimentinhas no mesmo formulário." },
      { comando: "/divisao", titulo: "Divisões do mês", texto: "Séries A, B e C. No fim de cada mês, os 3 primeiros sobem, os 3 últimos caem e o campeão de cada série ganha pontos." },
      { comando: "/copa", titulo: "Copa do servidor", texto: "Mata-mata entre membros: em cada fase, passa quem fizer mais pontos de palpite na rodada." },
      { titulo: "Rei da rodada", texto: "Quem fizer mais pontos na rodada ganha coroa nos rankings, título, prêmio e cargo até a próxima rodada." },
      { comando: "/visuais", titulo: "Loja de visuais", texto: "Títulos para o perfil, molduras para o cartão do site, selos ao lado do nome e cores do nome." },
      { comando: "/album", titulo: "Álbum de figurinhas", texto: "Três figurinhas por time e cinco especiais. Ganhe pacotes jogando, troque repetidas e complete times para ganhar pontos." },
      { comando: "/meus-numeros", titulo: "Seus números por time", texto: "Em quais times você mais acerta e mais erra o resultado." },
      { comando: "/comparar", titulo: "Cara a cara", texto: "Compare com outra pessoa: rodadas em comum, palpites iguais e duelos. No site também, em /comparar." },
      { comando: "/retrospectiva", titulo: "Retrospectiva da temporada", texto: "Placar favorito, maior zebra cravada, melhor rodada e uma imagem para postar." },
      { titulo: "Páginas novas no site", texto: "Divisões, copa, ranking de cada liga e comparação. O perfil ganhou números por time, retrospectiva e sua moldura." },
      { titulo: "Palpito no celular", texto: "Adicione o site à tela inicial e ligue o sino para receber aviso de jogo começando sem palpite seu." },
      { titulo: "Proteção contra contas falsas", texto: "Duelos e indicações com regras de idade de conta e limites entre as mesmas pessoas." },
      { equipe: true, titulo: "Configurar os jogos", texto: "/config-jogos ajusta rei da rodada, divisões, preço do pacote, loja de visuais, cores de nome e antifraude. /copa criar abre uma copa." },
      { equipe: true, titulo: "Alertas de fraude", texto: "Transferências altas entre as mesmas pessoas, duelos sempre ganhos pelo mesmo lado e indicações em massa chegam no canal da equipe." },
    ],
    en: {
      titulo: "Divisions, Server Cup, sticker album and cosmetics shop",
      resumo: "Predict from the Palpito Hub, new competitions, a sticker collection and ways to show off your style.",
      itens: [
        { titulo: "Predict from the Hub", texto: "Tap Palpitar, pick the match and type the score. You can bet Pimentinhas in the same form." },
        { titulo: "Monthly divisions", texto: "Série A, B and C. At the end of each month, the top 3 go up, the bottom 3 go down and each division's champion earns points." },
        { titulo: "Server Cup", texto: "A knockout between members: in each stage, whoever scores more prediction points in the round goes through." },
        { titulo: "Round King", texto: "Whoever scores the most points in the round gets a crown in the rankings, a title, a prize and a role until the next round." },
        { titulo: "Cosmetics shop", texto: "Titles for your profile, frames for your site card, badges next to your name and name colors." },
        { titulo: "Sticker album", texto: "Three stickers per team plus five specials. Earn packs by playing, trade duplicates and complete teams to earn points." },
        { titulo: "Your numbers by team", texto: "Which teams you get the result right most often, and which ones you miss the most." },
        { titulo: "Head to head", texto: "Compare yourself with someone else: rounds in common, matching predictions and duels. Also on the site, at /comparar." },
        { titulo: "Season recap", texto: "Your favorite score, biggest upset you nailed exactly, best round and an image to share." },
        { titulo: "New pages on the site", texto: "Divisions, Server Cup, rankings for each league and comparison. Profiles now show numbers by team, the season recap and your frame." },
        { titulo: "Palpito on your phone", texto: "Add the site to your home screen and turn on the bell to get a heads-up when a match is starting without your prediction." },
        { titulo: "Protection against fake accounts", texto: "Duels and referrals now have account age rules and limits between the same people." },
        { titulo: "Setting up the games", texto: "/config-jogos adjusts Round King, divisions, pack price, the cosmetics shop, name colors and anti-fraud. /copa criar opens a Server Cup." },
        { titulo: "Fraud alerts", texto: "Large transfers between the same people, duels always won by the same side and mass referrals are flagged in the staff channel." },
      ],
    },
  },
  {
    data: "2026-11-30",
    titulo: "Central do Palpito: tudo sem digitar comando",
    resumo: "Um painel com botões e menus no Discord para quem não curte comandos.",
    itens: [
      { titulo: "Central do Palpito", texto: "Uma mensagem fixa com botões: perfil, missões, coringa, conquistas, duelo, ligas, bolão, meu time, lembretes, indicação e estatísticas. A resposta aparece só para quem clicou." },
      { titulo: "Coringa e bolão no menu", texto: "Escolha o jogo coringa, o campeão e os rebaixados direto numa lista, sem digitar nome de time." },
      { titulo: "Duelo em dois toques", texto: "Escolha a pessoa no menu e o valor numa lista. O desafio aparece no canal para ela aceitar." },
      { titulo: "Ligas e lembretes em um botão", texto: "Crie ou entre numa liga com o código, e ligue os lembretes ou seu perfil no site com um clique." },
      { equipe: true, titulo: "Publicar a Central", texto: "Use /setup-painel no canal escolhido e fixe a mensagem. Os botões continuam funcionando depois de reiniciar o bot." },
    ],
    en: {
      titulo: "Palpito Hub: everything without typing a command",
      resumo: "A panel with buttons and menus on Discord for people who aren't into commands.",
      itens: [
        { titulo: "Palpito Hub", texto: "A pinned message with buttons: profile, missions, joker game, achievements, duel, leagues, season pool, my team, reminders, referral and stats. The reply is only visible to whoever clicked." },
        { titulo: "Joker game and season pool in the menu", texto: "Pick your joker game, the champion and the relegated teams straight from a list, without typing team names." },
        { titulo: "A duel in two taps", texto: "Pick the person from the menu and the amount from a list. The challenge shows up in the channel for them to accept." },
        { titulo: "Leagues and reminders in one button", texto: "Create or join a league with its code, and turn on reminders or your site profile with one click." },
        { titulo: "Publishing the Hub", texto: "Use /setup-painel in the channel you choose and pin the message. The buttons keep working after the bot restarts." },
      ],
    },
  },
  {
    data: "2026-11-30",
    titulo: "Novidades e documentação no site",
    resumo: "Tudo o que muda no Palpito agora fica registrado aqui.",
    itens: [
      { titulo: "Página de novidades", texto: "As notas de cada atualização, da mais nova para a mais antiga." },
      { titulo: "Documentação completa", texto: "Como funciona cada parte do Palpito e todos os comandos do bot, com busca." },
    ],
    en: {
      titulo: "What's new and docs on the site",
      resumo: "Every change to Palpito is now recorded here.",
      itens: [
        { titulo: "What's new page", texto: "The notes for every update, from newest to oldest." },
        { titulo: "Full documentation", texto: "How every part of Palpito works and all the bot's commands, with search." },
      ],
    },
  },
  {
    data: "2026-11-30",
    titulo: "Missões, coringa, bolão da temporada e torcidas",
    resumo: "Mais jeitos de ganhar pontos toda semana e fotos do Discord nos rankings.",
    itens: [
      { comando: "/missoes", titulo: "Missões da semana", texto: "Três missões por semana, renovadas toda segunda. Cada uma vale 30 pts, e completar as três dá mais 30 de bônus." },
      { comando: "/coringa", titulo: "Jogo coringa", texto: "Escolha um jogo da rodada antes de começar. O que seu palpite render nele entra de novo na carteira." },
      { comando: "/bolao-temporada", titulo: "Bolão da temporada", texto: "Palpite campeão, quatro rebaixados e artilheiro. Paga no fim do campeonato." },
      { comando: "/meu-time", titulo: "Disputa das torcidas", texto: "Escolha seu time do coração e veja com /torcidas qual torcida da comunidade palpita melhor." },
      { comando: "/indicacao", titulo: "Indicação premiada", texto: "Quem te convidou ganha 50 pts e você ganha 25 quando palpitar em 3 rodadas." },
      { titulo: "Avisos de gol", texto: "Gols e fim de jogo no canal do Discord, com quantos palpites ainda podem cravar o placar." },
      { titulo: "Fotos nos rankings", texto: "Estatísticas e hall da fama mostram a foto do Discord de cada pessoa." },
      { equipe: true, titulo: "Painel da equipe no site", texto: "Página /equipe para soltar relâmpago, marcar a resposta certa e publicar anúncios." },
      { equipe: true, titulo: "Operação", texto: "Backup diário do banco, alertas por DM ao dono, /economia, /relatorio-mes e /equipe para configurar." },
    ],
    en: {
      titulo: "Missions, joker game, season pool and fan bases",
      resumo: "More ways to earn points every week, and Discord avatars in the rankings.",
      itens: [
        { titulo: "Weekly missions", texto: "Three missions a week, refreshed every Monday. Each one is worth 30 pts, and completing all three adds a 30-point bonus." },
        { titulo: "Joker game", texto: "Pick one match from the round before it starts. Whatever your prediction earns there goes into your wallet a second time." },
        { titulo: "Season pool", texto: "Predict the champion, the four relegated teams and the top scorer. It pays out at the end of the championship." },
        { titulo: "Fan base battle", texto: "Choose your favorite team and use /torcidas to see which fan base in the community predicts best." },
        { titulo: "Referral rewards", texto: "Whoever invited you gets 50 pts and you get 25 once you've predicted in 3 rounds." },
        { titulo: "Goal alerts", texto: "Goals and full time posted in the Discord channel, with how many predictions can still hit the exact score." },
        { titulo: "Avatars in the rankings", texto: "Stats and the Hall of fame show each person's Discord avatar." },
        { titulo: "Staff panel on the site", texto: "The /equipe page to launch flash predictions, mark the right answer and publish announcements." },
        { titulo: "Operations", texto: "Daily database backup, DM alerts to the owner, plus /economia, /relatorio-mes and /equipe for configuration." },
      ],
    },
  },
  {
    data: "2026-11-30",
    titulo: "Perfil, conquistas, ligas e duelos",
    resumo: "Cada membro ganhou um perfil, e o site ganhou quatro páginas novas.",
    itens: [
      { comando: "/perfil", titulo: "Seu perfil", texto: "Pontos, posição no ranking, palpites, placares exatos, eventos e sequência de dias participando." },
      { comando: "/conquistas", titulo: "25 conquistas", texto: "Com barra de progresso das que faltam. Quem já jogava ganhou as conquistas do histórico." },
      { comando: "/duelo", titulo: "Duelos 1x1", texto: "Desafie alguém valendo pontos. Quem fizer mais pontos de palpite na rodada leva tudo; empate devolve." },
      { comando: "/liga", titulo: "Ligas entre amigos", texto: "Crie uma liga com código e tenha um ranking só seu e dos amigos, com os mesmos palpites." },
      { comando: "/tendencia", titulo: "O que a comunidade acha", texto: "Quanta gente palpitou em cada resultado e o placar mais palpitado de cada jogo." },
      { titulo: "Palpite relâmpago", texto: "Perguntas rápidas com botões durante os jogos. Acertou, ganhou pontos." },
      { comando: "/preferencias", titulo: "Lembretes e perfil público", texto: "DM até 3h antes de um jogo sem palpite seu, e uma página pessoal no site com imagem para postar." },
      { titulo: "Resumo da semana", texto: "Toda segunda: quem mais somou pontos, a maior zebra, o placar raro e as conquistas novas." },
      { titulo: "Páginas novas no site", texto: "Rodada ao vivo, hall da fama, agenda com botão para o calendário e perfil de cada membro. Menu também no celular." },
    ],
    en: {
      titulo: "Profiles, achievements, leagues and duels",
      resumo: "Every member got a profile, and the site got four new pages.",
      itens: [
        { titulo: "Your profile", texto: "Points, ranking position, predictions, exact scores, events and your streak of days taking part." },
        { titulo: "25 achievements", texto: "With a progress bar for the ones still missing. People who were already playing got the achievements from their history." },
        { titulo: "1v1 duels", texto: "Challenge someone with points on the line. Whoever scores more prediction points in the round takes it all; a draw refunds both." },
        { titulo: "Leagues with friends", texto: "Create a league with a code and get a ranking just for you and your friends, using the same predictions." },
        { titulo: "What the community thinks", texto: "How many people predicted each result, and the most predicted score for every match." },
        { titulo: "Flash predictions", texto: "Quick questions with buttons during matches. Get it right, earn points." },
        { titulo: "Reminders and public profile", texto: "A DM up to 3h before a match you haven't predicted, and a personal page on the site with an image to share." },
        { titulo: "Weekly recap", texto: "Every Monday: who added the most points, the biggest upset, the rare score and the new achievements." },
        { titulo: "New pages on the site", texto: "Live round, Hall of fame, schedule with an add-to-calendar button and a profile for every member. The menu works on phones too." },
      ],
    },
  },
  {
    data: "2026-11-30",
    titulo: "Estatísticas da comunidade",
    resumo: "Quem mais participa, quem mais pontua e como o servidor usa o bot.",
    itens: [
      { titulo: "Página de estatísticas", texto: "Mais ativos, top pontos, eventos, palpiteiros e pódios do quiz, com gráficos mês a mês e uso do bot." },
      { comando: "/estatisticas", titulo: "Resumo no Discord", texto: "Os rankings principais direto no Discord, com link para a página completa." },
    ],
    en: {
      titulo: "Community stats",
      resumo: "Who takes part the most, who scores the most and how the server uses the bot.",
      itens: [
        { titulo: "Stats page", texto: "Most active, top points, events, predictors and quiz podiums, with month-by-month charts and bot usage." },
        { titulo: "Summary on Discord", texto: "The main rankings right on Discord, with a link to the full page." },
      ],
    },
  },
  {
    data: "2026-11-29",
    titulo: "Site novo",
    resumo: "Visual de estádio à noite em todo o site e ícone novo.",
    itens: [
      { titulo: "Página inicial nova", texto: "Próximo jogo com contagem para o apito, números da rodada, os três modos e o passo a passo." },
      { titulo: "Visual novo", texto: "Gramado à noite, placar de LED e o novo ícone do Palpito em todas as páginas." },
      { equipe: true, titulo: "Painel do quiz refeito", texto: "Criar quiz só com o nome, colar várias perguntas de uma vez e gerar perguntas com IA." },
    ],
    en: {
      titulo: "New site",
      resumo: "A stadium-at-night look across the whole site, and a new icon.",
      itens: [
        { titulo: "New home page", texto: "The next match with a countdown to kickoff, round numbers, the three modes and a step-by-step guide." },
        { titulo: "New look", texto: "A pitch at night, an LED scoreboard and the new Palpito icon on every page." },
        { titulo: "Quiz panel rebuilt", texto: "Create a quiz with just a name, paste several questions at once and generate questions with AI." },
      ],
    },
  },
  {
    data: "2026-11-27",
    titulo: "Palpites pelo site e escudos dos times",
    resumo: "Dá para palpitar sem abrir o Discord.",
    itens: [
      { titulo: "Palpite pelo site", texto: "Entre com o Discord e palpite nos três modos (Grátis, Pimentinhas e CHZ), cravando vários jogos de uma vez." },
      { titulo: "Escudos na rodada", texto: "A mensagem da rodada no Discord mostra o escudo de cada time." },
    ],
    en: {
      titulo: "Predictions on the site and team crests",
      resumo: "You can predict without opening Discord.",
      itens: [
        { titulo: "Predict on the site", texto: "Log in with Discord and predict in all three modes (Free, Pimentinhas and CHZ), filling in several matches at once." },
        { titulo: "Crests in the round", texto: "The round message on Discord shows each team's crest." },
      ],
    },
  },
];
