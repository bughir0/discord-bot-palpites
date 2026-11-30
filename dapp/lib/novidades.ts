/**
 * Notas de atualização do Palpito (página /novidades).
 * A cada atualização publicada, adicione uma entrada NO TOPO desta lista.
 * `comando` aparece em destaque (ex.: "/perfil"); `equipe: true` vai para a parte "Para a equipe".
 */
export type ItemNovidade = { titulo: string; texto: string; comando?: string; equipe?: boolean };
export type Atualizacao = { data: string; titulo: string; resumo: string; itens: ItemNovidade[] };

export const ATUALIZACOES: Atualizacao[] = [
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
  },
  {
    data: "2026-11-30",
    titulo: "Novidades e documentação no site",
    resumo: "Tudo o que muda no Palpito agora fica registrado aqui.",
    itens: [
      { titulo: "Página de novidades", texto: "As notas de cada atualização, da mais nova para a mais antiga." },
      { titulo: "Documentação completa", texto: "Como funciona cada parte do Palpito e todos os comandos do bot, com busca." },
    ],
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
  },
  {
    data: "2026-11-30",
    titulo: "Estatísticas da comunidade",
    resumo: "Quem mais participa, quem mais pontua e como o servidor usa o bot.",
    itens: [
      { titulo: "Página de estatísticas", texto: "Mais ativos, top pontos, eventos, palpiteiros e pódios do quiz, com gráficos mês a mês e uso do bot." },
      { comando: "/estatisticas", titulo: "Resumo no Discord", texto: "Os rankings principais direto no Discord, com link para a página completa." },
    ],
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
  },
  {
    data: "2026-11-27",
    titulo: "Palpites pelo site e escudos dos times",
    resumo: "Dá para palpitar sem abrir o Discord.",
    itens: [
      { titulo: "Palpite pelo site", texto: "Entre com o Discord e palpite nos três modos (Grátis, Pimentinhas e CHZ), cravando vários jogos de uma vez." },
      { titulo: "Escudos na rodada", texto: "A mensagem da rodada no Discord mostra o escudo de cada time." },
    ],
  },
];
