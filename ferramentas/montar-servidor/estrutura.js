/**
 * Molde do servidor oficial do Palpito: cargos, categorias, canais, permissões e mensagens.
 * Para mudar o servidor, mude aqui; a ferramenta (montar.js) cria só o que ainda não existe.
 */

/* Permissões do Discord (bits). */
const P = {
  CRIAR_CONVITE: 1n << 0n,
  EXPULSAR: 1n << 1n,
  BANIR: 1n << 2n,
  ADMIN: 1n << 3n,
  GERENCIAR_CANAIS: 1n << 4n,
  REAGIR: 1n << 6n,
  VER_AUDITORIA: 1n << 7n,
  VER: 1n << 10n,
  ENVIAR: 1n << 11n,
  GERENCIAR_MENSAGENS: 1n << 13n,
  LINKS: 1n << 14n,
  ANEXOS: 1n << 15n,
  HISTORICO: 1n << 16n,
  MENCIONAR_TODOS: 1n << 17n,
  EMOJIS_EXTERNOS: 1n << 18n,
  CONECTAR: 1n << 20n,
  FALAR: 1n << 21n,
  SILENCIAR: 1n << 22n,
  MOVER: 1n << 24n,
  GERENCIAR_CARGOS: 1n << 28n,
  COMANDOS: 1n << 31n,
  GERENCIAR_TOPICOS: 1n << 34n,
  CRIAR_TOPICOS: 1n << 35n,
  CRIAR_TOPICOS_PRIVADOS: 1n << 36n,
  ENVIAR_EM_TOPICOS: 1n << 38n,
  CASTIGO: 1n << 40n,
};
const ESCRITA = P.ENVIAR | P.CRIAR_TOPICOS | P.CRIAR_TOPICOS_PRIVADOS | P.ENVIAR_EM_TOPICOS;
/** O que o bot precisa nos canais só de leitura e nos privados. */
const BOT_NO_CANAL = P.VER | P.ENVIAR | P.LINKS | P.ANEXOS | P.HISTORICO | P.REAGIR | P.EMOJIS_EXTERNOS | P.GERENCIAR_MENSAGENS | P.ENVIAR_EM_TOPICOS;

/* Cargos, de cima para baixo. */
const CARGOS = [
  { chave: 'equipe', nome: 'Equipe Palpito', cor: 0xf7b731, separado: true, mencionavel: false, permissoes: P.ADMIN },
  { chave: 'moderacao', nome: 'Moderação', cor: 0x2ecc71, separado: true, mencionavel: false,
    permissoes: P.GERENCIAR_MENSAGENS | P.EXPULSAR | P.CASTIGO | P.GERENCIAR_TOPICOS | P.SILENCIAR | P.MOVER | P.VER_AUDITORIA },
  { chave: 'parceiro', nome: 'Parceiro', cor: 0x5865f2, separado: true, mencionavel: false, permissoes: 0n },
  { chave: 'rei', nome: 'Rei da Rodada', cor: 0xffd700, separado: true, mencionavel: false, permissoes: 0n },
  { chave: 'palpiteiro', nome: 'Palpiteiro', cor: 0x1f8b4c, separado: false, mencionavel: true, permissoes: 0n },
  { chave: 'avisos', nome: 'Avisos', cor: 0x95a5a6, separado: false, mencionavel: true, permissoes: 0n },
];

/*
 * Modos de categoria:
 *  - leitura: todos veem, só a equipe e o bot escrevem (botões e reações funcionam)
 *  - aberto:  todos veem e conversam
 *  - equipe:  só Equipe e Moderação veem
 */
const CATEGORIAS = [
  {
    nome: '📌 COMECE AQUI', modo: 'leitura',
    canais: [
      { chave: 'boas-vindas', nome: '👋・boas-vindas', topico: 'O que é o Palpito e como começar.' },
      { chave: 'regras', nome: '📜・regras', topico: 'Regras do servidor e da liga.' },
      { chave: 'anuncios', nome: '📢・anúncios', topico: 'Novidades importantes da equipe do Palpito.' },
      { chave: 'novidades', nome: '✨・novidades', topico: 'Notas de cada atualização do bot e do site.' },
      { chave: 'adicionar', nome: '🤖・adicione-o-bot', topico: 'Leve o Palpito para o seu servidor e jogue a mesma liga.' },
    ],
  },
  {
    nome: '⚽ LIGA PALPITO', modo: 'leitura',
    canais: [
      { chave: 'central', nome: '🎮・central-do-palpito', topico: 'Tudo sem digitar comando: toque nos botões. Use /setup-painel aqui.' },
      { chave: 'rodada', nome: '⚽・rodada', topico: 'A rodada da liga com os botões de palpite. Fecha no apito inicial de cada jogo.' },
      { chave: 'resultados', nome: '📋・resultados', topico: 'Resultados e pontuação de cada rodada.' },
      { chave: 'ao-vivo', nome: '🔴・ao-vivo', topico: 'Gols e fim de jogo durante a rodada.' },
      { chave: 'rei', nome: '👑・rei-e-rankings', topico: 'Rei da rodada, divisões, copa e resumo da semana.' },
    ],
  },
  {
    nome: '💬 COMUNIDADE', modo: 'aberto',
    canais: [
      { chave: 'geral', nome: '💬・geral', topico: 'Papo livre. Respeito sempre.' },
      { chave: 'resenha', nome: '🏟️・resenha-do-brasileirão', topico: 'Jogos, times, mercado e zoeira saudável.' },
      { chave: 'duelos', nome: '⚔️・duelos-e-trocas', topico: 'Desafios de duelo e trocas de figurinhas do álbum.' },
      { chave: 'comandos', nome: '🤖・comandos', topico: 'Use os comandos do Palpito aqui (/perfil, /ranking, /album...).' },
      { chave: 'midia', nome: '📸・mídia', topico: 'Prints, memes e imagens de perfil para compartilhar.' },
    ],
  },
  {
    nome: '🎉 EVENTOS', modo: 'aberto',
    canais: [
      { chave: 'eventos', nome: '🎉・eventos', topico: 'Eventos da comunidade. Participe pelos botões.', leitura: true },
      { chave: 'quiz', nome: '🧠・quiz', topico: 'Quiz ao vivo: só a primeira resposta vale.' },
      { chave: 'bingo', nome: '🎟️・bingo', topico: 'Bingo de fichas com sorteio automático.', leitura: true },
      { chave: 'loja', nome: '🛍️・loja', topico: 'Troque seus pontos por itens.', leitura: true },
    ],
  },
  {
    nome: '🛟 SUPORTE', modo: 'aberto',
    canais: [
      { chave: 'ajuda', nome: '❓・ajuda', topico: 'Dúvidas sobre o bot, o site ou a liga. Veja também /ajuda.' },
      { chave: 'bugs', nome: '🐛・reportar-bug', topico: 'Achou um erro? Conte o que fez, o que esperava e o que aconteceu (com print).' },
      { chave: 'sugestoes', nome: '💡・sugestões', topico: 'Ideias para o Palpito. Uma por mensagem.' },
      { chave: 'tickets', nome: '🎫・abrir-ticket', topico: 'Atendimento privado com a equipe. Use /ticket setup aqui.', leitura: true },
      { chave: 'donos', nome: '🤝・donos-de-servidor', topico: 'Para quem colocou o Palpito no próprio servidor: configuração e parcerias.' },
    ],
  },
  {
    nome: '🔒 EQUIPE', modo: 'equipe',
    canais: [
      { chave: 'equipe', nome: '🛡️・equipe', topico: 'Conversa da equipe.' },
      { chave: 'alertas', nome: '🚨・alertas', topico: 'Alertas automáticos do bot (/equipe canais equipe:).' },
      { chave: 'logs', nome: '📜・logs', topico: 'Registro de ações da equipe e do bot.' },
      { chave: 'backup', nome: '💾・backup', topico: 'Backup diário do banco. Só a Equipe Palpito vê.', soEquipe: true },
    ],
  },
  {
    nome: '🔊 VOZ', modo: 'aberto',
    canais: [
      { chave: 'voz-resenha', nome: '🔊 Resenha', tipo: 'voz' },
      { chave: 'voz-jogo', nome: '📺 Jogo ao vivo', tipo: 'voz' },
    ],
  },
];

/* Mensagens que o bot publica (opcional). {site}, {convite}, {canal:chave} e {cargo:chave} são trocados na hora. */
const MENSAGENS = [
  {
    canal: 'boas-vindas',
    embeds: [{
      cor: 0xf7b731,
      titulo: '⚽ Bem-vindo ao Palpito',
      texto: [
        'O **Palpito** é o bolão do **Brasileirão** jogado por comunidades do Discord. Todo mundo, de todos os servidores, palpita na mesma rodada e disputa o mesmo ranking.',
        '',
        '**Como começar**',
        '**1.** Leia as {canal:regras}.',
        '**2.** Abra a {canal:central} e toque em **⚽ Palpitar**: escolha o jogo e digite o placar.',
        '**3.** Acompanhe a {canal:rodada}, os {canal:resultados} e os gols em {canal:ao-vivo}.',
        '',
        '**Acertou o placar, ganha mais pontos.** Os pontos valem na loja, nos duelos, no álbum de figurinhas e no ranking da temporada.',
        '',
        'Dúvidas? {canal:ajuda} · Quer o Palpito no seu servidor? {canal:adicionar}',
      ],
    }],
    botoes: [{ rotulo: 'Palpitar pelo site', url: '{site}/palpites' }, { rotulo: 'Como funciona', url: '{site}/documentacao' }],
  },
  {
    canal: 'regras',
    embeds: [{
      cor: 0xf7b731,
      titulo: '📜 Regras',
      texto: [
        '**1.** Respeito com todo mundo. Sem ofensa, preconceito, assédio ou ameaça.',
        '**2.** Zoeira de futebol é bem-vinda; ataque pessoal não.',
        '**3.** Sem spam, flood ou divulgação sem autorização (servidores parceiros pedem em {canal:donos}).',
        '**4.** Uma conta por pessoa. Contas falsas para ganhar pontos, duelos combinados ou passar pontos entre contas levam a banimento e a pontos zerados.',
        '**5.** A equipe nunca pede senha, token ou frase de recuperação de carteira. Desconfie de qualquer DM pedindo isso.',
        '**6.** Use cada canal para o que ele é. Dúvidas em {canal:ajuda}, erros em {canal:bugs}.',
        '**7.** Siga os Termos de Serviço e as Diretrizes da Comunidade do Discord.',
        '',
        'A equipe pode remover mensagens e aplicar castigo ou banimento quando as regras forem quebradas.',
      ],
    }],
  },
  {
    canal: 'adicionar',
    embeds: [{
      cor: 0x5865f2,
      titulo: '🤖 Leve o Palpito para o seu servidor',
      texto: [
        'Seu servidor joga a **mesma liga** que todo mundo: mesma rodada, mesmos pontos e o mesmo ranking, e ainda dá para ver o ranking só da sua comunidade.',
        '',
        '**1.** Toque em **Adicionar ao servidor** abaixo.',
        '**2.** No seu servidor, use `/servidor canais palpites:#canal`.',
        '**3.** Use `/setup-painel` para publicar a Central do Palpito.',
        '',
        'Quer que eventos, quiz e bingo do seu servidor deem pontos da liga? Peça para virar **parceiro** em {canal:donos}.',
      ],
    }],
    botoes: [{ rotulo: 'Adicionar ao servidor', url: '{convite}' }, { rotulo: 'Site do Palpito', url: '{site}' }],
  },
  {
    canal: 'novidades',
    embeds: [{
      cor: 0xf7b731,
      titulo: '✨ Novidades do Palpito',
      texto: [
        'Todas as atualizações do bot e do site ficam listadas no site, da mais nova para a mais antiga.',
        'Os anúncios importantes também saem em {canal:anuncios}.',
      ],
    }],
    botoes: [{ rotulo: 'Ver as novidades', url: '{site}/novidades' }],
  },
];

module.exports = { P, ESCRITA, BOT_NO_CANAL, CARGOS, CATEGORIAS, MENSAGENS };
