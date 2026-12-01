/**
 * Textos do site em português (padrão) e inglês.
 * A escolha fica no cookie `palpito.idioma` (o mesmo do site principal).
 */
export type Idioma = 'pt' | 'en';

const COOKIE = 'palpito.idioma';

const pt = {
  langHtml: 'pt-BR',
  locale: 'pt-BR',

  /* Topo */
  links: { jogos: 'Jogos', meus: 'Meus palpites', ranking: 'Ranking', carteira: 'Carteira', contaChz: 'Conta CHZ', regras: 'Regras' },
  inicio: 'Palpito, início',
  secoes: 'Seções',
  sair: 'Sair',
  entrarDiscord: 'Entrar com Discord',
  idioma: 'Idioma',

  /* Página */
  botOffline: 'Não deu pra falar com o bot agora. Tente de novo em instantes.',
  previaLogin: 'Esta é uma prévia. O login funciona no site do bot.',
  loginNaoCarregou: 'O login não carregou. Recarregue a página.',
  cravadoPrevia: (placar: string) => `Cravado na prévia: ${placar}`,
  cravado: (placar: string) => `Cravado: ${placar}`,
  variosCravados: (ok: number, total: number): string => (ok === total ? `${ok} palpites cravados.` : `${ok} de ${total} palpites cravados.`),
  previaVerificacao: 'Esta é uma prévia. A verificação funciona no site do bot.',
  semCarteira: 'Nenhuma carteira encontrada. Instale a MetaMask ou abra o site pelo app MetaMask.',
  semConta: 'Nenhuma conta foi escolhida na carteira.',
  carteiraVerificada: 'Carteira verificada. Depósitos dela agora caem no seu saldo.',
  canceladoCarteira: 'Você cancelou na carteira. Nada mudou.',
  falhaVerificar: 'Não deu para verificar. Tente de novo.',
  carteiraRemovida: 'Carteira removida do seu perfil.',
  avisoPrevia: 'Prévia com jogos de exemplo. No site do bot você entra com o Discord e o palpite vale de verdade.',
  chz: {
    titulo: 'Conta CHZ',
    texto: 'O Palpito CHZ/Fan Token fica só aqui no site: saldo, depósito, saque e histórico. No Discord seguem o Grátis e o Pimentinhas.',
    previa: 'Isto é uma prévia. Entre pelo site do bot para usar sua conta CHZ.',
    semLogin: 'Entre com o Discord para ver sua conta CHZ.',
    carregando: 'Carregando sua conta CHZ…',
    desligado: 'O CHZ está desligado pela equipe agora. Saldo e saque continuam disponíveis.',
    saldo: 'Saldo',
    rede: (r: string) => `Na ${r}.`,
    regras: (e: number, v: number, min: string, max: string) => `Placar exato paga ${e}×, só o vencedor paga ${v}×. Aposta de ${min} a ${max} CHZ, na aba CHZ/Fan Token dos jogos.`,
    depositar: 'Depositar',
    copiar: 'Copiar endereço',
    copiarFalhou: 'Não consegui copiar. Selecione o endereço e copie à mão.',
    depositoComo: (min: string) => `Envie CHZ da sua carteira verificada para este endereço. Mínimo ${min}. Ele cai sozinho em alguns minutos.`,
    semCarteira: 'Verifique sua carteira em Sua carteira CHZ, logo acima, antes de depositar ou sacar.',
    semEndereco: 'A carteira de depósito ainda não foi configurada pela equipe.',
    confirmarRotulo: 'Já enviou? Cole o hash da transação para creditar na hora',
    confirmar: 'Confirmar',
    confirmando: 'Confirmando…',
    depositoCreditado: (v: string) => `Depósito de ${v} creditado.`,
    sacar: 'Sacar',
    valor: 'Valor em CHZ',
    minimo: (m: string) => `Mínimo ${m}`,
    destino: 'Carteira de destino',
    pedirSaque: 'Pedir saque',
    pedindo: 'Pedindo…',
    saqueComo: 'A equipe paga na sua carteira verificada e avisa por DM no Discord.',
    saqueNaFila: 'Você já tem um saque na fila. Assim que a equipe pagar, dá para pedir outro.',
    saquePedido: (id: number) => `Saque #${id} na fila. A equipe avisa por DM quando pagar.`,
    apostas: 'Apostas em CHZ',
    depositos: 'Depósitos',
    saques: 'Saques',
    nenhuma: 'Nenhuma ainda.',
    nenhum: 'Nenhum ainda.',
    ganhou: (v: string) => `ganhou ${v}`,
    statusAposta: { pending: 'Em aberto', won: 'Ganhou', lost: 'Perdeu', refunded: 'Devolvida' } as Record<string, string>,
    statusDeposito: { pending: 'Aguardando', credited: 'Creditado', orphan: 'Sem dono (fale com a equipe)', rejected: 'Recusado', below_min: 'Abaixo do mínimo' } as Record<string, string>,
    statusSaque: { pending: 'Na fila', paid: 'Pago', rejected: 'Recusado e devolvido' } as Record<string, string>,
  },
  jogosTitulo: 'Os jogos da rodada',
  jogosTexto: 'Preenche quantos quiser e crava tudo de uma vez.',
  vazioJogosSemLogin: 'Entra com o Discord pra ver os jogos e palpitar.',
  vazioSemRodada: 'Nenhuma rodada aberta agora. Quando a próxima abrir no Discord, os jogos aparecem aqui.',
  rodape: 'Palpito, o bolão do Brasileirão da comunidade no Discord.',

  /* API */
  respostaInvalida: 'Resposta inválida do servidor.',
  algoErrado: 'Algo deu errado. Tente de novo.',
  loginCancelado: 'Login cancelado. Tente entrar de novo.',

  /* Placar */
  tituloRodada: (n: number) => `${n}ª rodada do Brasileirão`,
  tituloSemRodada: 'Palpites do Brasileirão',
  subtitulo: 'Crava o placar antes do apito. Vale aqui e no Discord, com a mesma conta.',
  nenhumJogoAberto: 'Nenhum jogo aberto agora. Quando a próxima rodada abrir no Discord, ela aparece aqui.',
  semLoginTexto: 'Entra com a sua conta do Discord pra ver os jogos e cravar. Precisa estar no servidor da comunidade.',
  jogoDe: (p: number, t: number) => `Jogo ${p} de ${t}`,
  paraApito: 'para o apito',
  preencheGols: 'Preenche os gols dos dois times.',
  dizChz: 'Diz quanto CHZ quer apostar.',
  dizPimentinhas: 'Diz quantas pimentinhas quer colocar.',
  valorChz: 'Valor em CHZ',
  pimentinhas: 'Pimentinhas',
  deAte: (min: string, max: string) => `de ${min} a ${max}`,
  voceTem: (n: number) => `você tem ${n}`,
  pts: 'pts',
  acao: (atualizar: boolean): string => (atualizar ? 'Atualizar' : 'Cravar'),
  acaoPalpite: (atualizar: boolean): string => (atualizar ? 'Atualizar palpite' : 'Cravar palpite'),
  cravadoBotao: 'Cravado',
  jogoAnterior: 'Jogo anterior',
  proximoJogo: 'Próximo jogo',
  pagaChz: (exato: number, venc: number) => `placar exato paga ${exato}×, vencedor ${venc}×`,
  desativadoAgora: 'desativado agora',
  pagaPimentinhas: (exato: number, venc: number) => `placar exato paga ${exato}×, vencedor ${venc}×`,
  pagaGratis: (exato: number, venc: number) => `placar exato vale ${exato} pts, vencedor ${venc} pt`,
  resumoPalpitados: 'palpitados',
  resumoPimentinhas: 'pimentinhas',

  /* Barra de modo */
  comoPalpitar: 'Como você quer palpitar',
  regraChz: (x: number) => `exato paga ${x}×`,
  desativado: 'desativado',
  regraPimentinhas: (x: number) => `exato paga ${x}×`,
  regraGratis: (x: number) => `exato vale ${x} pts`,

  /* Modos */
  modos: {
    chz: { nome: 'Palpito CHZ/Fan Token', curto: 'CHZ', explica: 'Aposta CHZ do seu saldo. Cravou o placar, multiplica.' },
    pimentinhas: { nome: 'Palpito Pimentinhas', curto: 'Pimentinhas', explica: 'Bota pimentinhas no jogo. Acertou, voltam multiplicadas; errou, ficam pelo caminho.' },
    gratis: { nome: 'Palpito Grátis', curto: 'Grátis', explica: 'De graça, valendo pontos no ranking da rodada e da temporada.' },
  },

  /* Bloqueios (regras.ts) */
  encerrado: 'Encerrado',
  pimentinhasColocadas: (n: number) => `${n} pimentinhas já colocadas`,
  chzApostadoJa: (v: string) => `${v} CHZ já apostados`,
  chzDesativado: 'CHZ desativado',
  placarTravado: 'Placar travado pela aposta',

  /* Volante */
  filtrarJogos: 'Filtrar jogos',
  todos: 'Todos',
  semPalpite: 'Sem palpite',
  todosCravados: 'Você já cravou todos os jogos abertos deste filtro. Boa!',
  nenhumJogoDia: 'Nenhum jogo neste dia.',
  nPalpites: (n: number) => `${n} palpites`,
  prontosNo: (modo: string) => `prontos no ${modo}`,
  descartar: 'Descartar',
  cravarOs: (n: number) => `Cravar os ${n}`,
  minimo: (min: string) => `mín. ${min}`,
  quantas: 'quantas?',
  chzApostados: (v: string) => `${v} CHZ apostados`,
  pimentinhasNoJogo: (n: number) => `${n} pimentinhas no jogo`,
  prontoPraCravar: 'Pronto pra cravar',

  /* Gols */
  maisGol: (time: string) => `Mais um gol para ${time}`,
  menosGol: (time: string) => `Menos um gol para ${time}`,
  golsDe: (time: string) => `Gols de ${time}`,

  /* Meus palpites */
  meusTitulo: 'Meus palpites',
  meusSemLogin: 'Entra com o Discord pra ver o que você cravou.',
  meusVazio: 'Nada cravado nesta rodada ainda. Bora começar pelo placar lá em cima.',
  meusCaption: 'Seus palpites desta rodada',
  colJogo: 'Jogo',
  colPlacar: 'Placar',
  colEmJogo: 'Em jogo',
  colSituacao: 'Situação',
  nPimentinhas: (n: number) => `${n} pimentinhas`,
  soGratis: 'Só o grátis',
  daPraMudar: 'Dá pra mudar',

  /* Ranking */
  rankingTextoRodada: 'Pontos do Palpito Grátis nesta rodada.',
  rankingTextoGeral: 'Soma de todas as rodadas.',
  rankingTitulo: 'Quem tá mandando bem',
  tipoRanking: 'Tipo de ranking',
  abaRodadaN: (n: number) => `Rodada ${n}`,
  abaRodada: 'Rodada',
  abaGeral: 'Geral',
  rankingSemLogin: 'Entra com o Discord pra ver o ranking da comunidade.',
  rankingVazio: 'Ninguém pontuou ainda. Os pontos entram quando os jogos terminam.',
  colTorcedor: 'Torcedor',
  colExatos: 'Exatos',
  colVencedor: 'Vencedor',
  colPontos: 'Pontos',
  voce: 'você',
  rankingTotal: (n: number) => `${n} torcedores no ranking. No Discord, /ranking mostra a lista toda.`,

  /* Carteira */
  cartEtapa1: 'Escolhe a conta na MetaMask.',
  cartEtapa2: 'Agora assina a mensagem na MetaMask. Não move nenhum CHZ.',
  cartSemLogin: 'Entra com o Discord primeiro.',
  cartOk: 'Tudo certo. Depósitos da carteira verificada caem no seu saldo.',
  cartSemMetamask: 'Abre este site pelo navegador do app MetaMask, ou instala a extensão no computador.',
  cartPronto: 'Um clique pra conectar e uma assinatura pra provar que a carteira é sua.',
  cartTexto: 'Pra apostar e sacar CHZ, a carteira precisa ser sua. A equipe nunca pede sua frase de recuperação.',
  cartTitulo: 'Sua carteira CHZ',
  esperandoMetamask: 'Esperando a MetaMask…',
  esperandoAssinatura: 'Esperando a assinatura…',
  verificarOutra: 'Verificar outra carteira',
  verificarCarteira: 'Verificar carteira',
  cartOutraSemMetamask: 'Pra verificar outra, abre pelo app MetaMask ou instala a extensão. ',
  cartCorretora: 'Endereço de corretora ou do app Socios não serve: não dá pra assinar com ele.',
  cartNoPerfil: 'Carteiras no seu perfil',
  nenhumaAinda: 'Nenhuma ainda.',
  entraPraVer: 'Entra pra ver as suas.',
  verificada: 'Verificada',
  naoVerificada: 'Não verificada',
  confirmarRemocao: 'Confirmar remoção',
  remover: 'Remover',

  /* Regras */
  perguntas: [
    ['Até quando dá pra palpitar?', 'Até o apito de cada jogo. Dá pra mudar até lá, menos quando já tem pimentinhas ou CHZ no jogo: aí o placar fica travado.'],
    ['E se o jogo for adiado?', 'As pimentinhas e o CHZ daquele jogo voltam pra você sozinhos.'],
    ['Meu depósito de CHZ não caiu.', 'Confere se saiu da carteira verificada. No Discord, o painel CHZ tem "Confirmar depósito"; se não resolver, abre um ticket.'],
  ] as [string, string][],
  regrasGratis: 'Grátis',
  regrasPimentinhas: 'Pimentinhas',
  regrasChz: 'CHZ/Fan Token',
  erroNada: 'nada',
  erroPerdePimentinhas: 'perde as pimentinhas',
  erroPerdeChz: 'perde o CHZ',
  regrasTexto: 'Um placar só vale pros três modos. Muda o que você coloca em jogo.',
  regrasTitulo: 'Quanto vale cada acerto',
  placarExato: 'placar exato',
  soVencedor: 'só o vencedor',
  errou: (x: string) => `Errou: ${x}.`,
  duvida: 'Ficou dúvida?',
  ajuda: 'No Discord, /ajuda explica o resto.',

  /* Avisos no celular */
  iphoneComo: 'No iPhone: toque em Compartilhar e depois em "Adicionar à Tela de Início". Abra o Palpito por lá para ligar os avisos.',
  iphoneAria: 'Como ligar avisos no iPhone',
  avisosDesligados: 'Avisos no celular desligados.',
  semPermissao: 'Sem permissão para notificar. Libere as notificações do site nas configurações do navegador.',
  pushIndisponivel: 'O bot não liberou os avisos agora. Tente mais tarde.',
  avisosLigadosMsg: 'Pronto! Você recebe um aviso quando um jogo estiver para começar sem palpite seu.',
  falhaAvisos: 'Não deu para ligar os avisos.',
  desligarAvisos: 'Desligar avisos no celular',
  avisarCelular: 'Avisar no celular antes dos jogos',
  avisosLigados: 'Avisos ligados',
  avisos: 'Avisos',

  /* Datas */
  dataADefinir: 'Data a definir',
  semData: 'Sem data',
  agora: 'agora',

  /* Prévia */
  demoNome: 'Torcedor (exemplo)',
};

export type Textos = typeof pt;

const en: Textos = {
  langHtml: 'en',
  locale: 'en-US',

  links: { jogos: 'Games', meus: 'My predictions', ranking: 'Leaderboard', carteira: 'Wallet', contaChz: 'CHZ account', regras: 'Rules' },
  inicio: 'Palpito, home',
  secoes: 'Sections',
  sair: 'Sign out',
  entrarDiscord: 'Sign in with Discord',
  idioma: 'Language',

  botOffline: "Couldn't reach the bot right now. Try again in a moment.",
  previaLogin: "This is a preview. Sign-in works on the bot's site.",
  loginNaoCarregou: "Sign-in didn't load. Reload the page.",
  cravadoPrevia: (placar) => `Predicted in the preview: ${placar}`,
  cravado: (placar) => `Prediction saved: ${placar}`,
  variosCravados: (ok, total) => (ok === total ? `${ok} ${ok === 1 ? 'prediction' : 'predictions'} saved.` : `${ok} of ${total} predictions saved.`),
  previaVerificacao: "This is a preview. Wallet verification works on the bot's site.",
  semCarteira: 'No wallet found. Install MetaMask or open the site in the MetaMask app.',
  semConta: 'No account was picked in the wallet.',
  carteiraVerificada: 'Wallet verified. Deposits from it now go to your balance.',
  canceladoCarteira: 'You cancelled in the wallet. Nothing changed.',
  falhaVerificar: "Couldn't verify. Try again.",
  carteiraRemovida: 'Wallet removed from your profile.',
  avisoPrevia: "Preview with sample games. On the bot's site you sign in with Discord and your predictions count for real.",
  chz: {
    titulo: 'CHZ account',
    texto: 'Palpito CHZ/Fan Token lives only here on the site: balance, deposits, withdrawals and history. Free and Pimentinhas stay on Discord.',
    previa: "This is a preview. Open the bot's site to use your CHZ account.",
    semLogin: 'Sign in with Discord to see your CHZ account.',
    carregando: 'Loading your CHZ account…',
    desligado: 'CHZ is turned off by the staff right now. Your balance and withdrawals are still available.',
    saldo: 'Balance',
    rede: (r: string) => `On ${r}.`,
    regras: (e: number, v: number, min: string, max: string) => `An exact score pays ${e}×, the winner only pays ${v}×. Bets from ${min} to ${max} CHZ, in the games' CHZ/Fan Token tab.`,
    depositar: 'Deposit',
    copiar: 'Copy address',
    copiarFalhou: "Couldn't copy. Select the address and copy it by hand.",
    depositoComo: (min: string) => `Send CHZ from your verified wallet to this address. Minimum ${min}. It shows up on its own in a few minutes.`,
    semCarteira: 'Verify your wallet in Your CHZ wallet, just above, before depositing or withdrawing.',
    semEndereco: "The staff hasn't set up the deposit wallet yet.",
    confirmarRotulo: 'Already sent it? Paste the transaction hash to credit it now',
    confirmar: 'Confirm',
    confirmando: 'Confirming…',
    depositoCreditado: (v: string) => `Deposit of ${v} credited.`,
    sacar: 'Withdraw',
    valor: 'Amount in CHZ',
    minimo: (m: string) => `Minimum ${m}`,
    destino: 'Destination wallet',
    pedirSaque: 'Request withdrawal',
    pedindo: 'Requesting…',
    saqueComo: 'The staff pays out to your verified wallet and lets you know by DM on Discord.',
    saqueNaFila: 'You already have a withdrawal in the queue. Once the staff pays it, you can request another.',
    saquePedido: (id: number) => `Withdrawal #${id} is in the queue. The staff will DM you when it's paid.`,
    apostas: 'CHZ bets',
    depositos: 'Deposits',
    saques: 'Withdrawals',
    nenhuma: 'None yet.',
    nenhum: 'None yet.',
    ganhou: (v: string) => `won ${v}`,
    statusAposta: { pending: 'Open', won: 'Won', lost: 'Lost', refunded: 'Refunded' } as Record<string, string>,
    statusDeposito: { pending: 'Waiting', credited: 'Credited', orphan: 'No owner (talk to the staff)', rejected: 'Rejected', below_min: 'Below minimum' } as Record<string, string>,
    statusSaque: { pending: 'In the queue', paid: 'Paid', rejected: 'Rejected and refunded' } as Record<string, string>,
  },
  jogosTitulo: "This round's games",
  jogosTexto: 'Fill in as many as you like and submit them all at once.',
  vazioJogosSemLogin: 'Sign in with Discord to see the games and predict.',
  vazioSemRodada: 'No round is open right now. When the next one opens on Discord, the games show up here.',
  rodape: "Palpito, the Discord community's Brasileirão prediction game.",

  respostaInvalida: 'Invalid response from the server.',
  algoErrado: 'Something went wrong. Try again.',
  loginCancelado: 'Sign-in cancelled. Try signing in again.',

  tituloRodada: (n) => `Brasileirão round ${n}`,
  tituloSemRodada: 'Brasileirão predictions',
  subtitulo: 'Nail the score before kickoff. It counts here and on Discord, with the same account.',
  nenhumJogoAberto: 'No games open right now. When the next round opens on Discord, it shows up here.',
  semLoginTexto: 'Sign in with your Discord account to see the games and predict. You need to be in the community server.',
  jogoDe: (p, t) => `Game ${p} of ${t}`,
  paraApito: 'to kickoff',
  preencheGols: 'Fill in the goals for both teams.',
  dizChz: 'Enter how much CHZ you want to bet.',
  dizPimentinhas: 'Enter how many Pimentinhas you want to bet.',
  valorChz: 'Amount in CHZ',
  pimentinhas: 'Pimentinhas',
  deAte: (min, max) => `${min} to ${max}`,
  voceTem: (n) => `you have ${n}`,
  pts: 'pts',
  acao: (atualizar) => (atualizar ? 'Update' : 'Predict'),
  acaoPalpite: (atualizar) => (atualizar ? 'Update prediction' : 'Submit prediction'),
  cravadoBotao: 'Saved',
  jogoAnterior: 'Previous game',
  proximoJogo: 'Next game',
  pagaChz: (exato, venc) => `exact score pays ${exato}×, winner ${venc}×`,
  desativadoAgora: 'turned off for now',
  pagaPimentinhas: (exato, venc) => `exact score pays ${exato}×, winner ${venc}×`,
  pagaGratis: (exato, venc) => `exact score is worth ${exato} pts, winner ${venc} pt`,
  resumoPalpitados: 'predicted',
  resumoPimentinhas: 'pimentinhas',

  comoPalpitar: 'How you want to predict',
  regraChz: (x) => `exact pays ${x}×`,
  desativado: 'turned off',
  regraPimentinhas: (x) => `exact pays ${x}×`,
  regraGratis: (x) => `exact is worth ${x} pts`,

  modos: {
    chz: { nome: 'Palpito CHZ/Fan Token', curto: 'CHZ', explica: 'Bet CHZ from your balance. Nail the score and it multiplies.' },
    pimentinhas: { nome: 'Palpito Pimentinhas', curto: 'Pimentinhas', explica: 'Put Pimentinhas on the game. Get it right and they come back multiplied; get it wrong and they are gone.' },
    gratis: { nome: 'Palpito Free', curto: 'Free', explica: 'Free, worth points on the round and season leaderboards.' },
  },

  encerrado: 'Closed',
  pimentinhasColocadas: (n) => `${n} Pimentinhas already placed`,
  chzApostadoJa: (v) => `${v} CHZ already bet`,
  chzDesativado: 'CHZ turned off',
  placarTravado: 'Score locked by your bet',

  filtrarJogos: 'Filter games',
  todos: 'All',
  semPalpite: 'No prediction',
  todosCravados: "You've predicted every open game in this filter. Nice!",
  nenhumJogoDia: 'No games on this day.',
  nPalpites: (n) => `${n} predictions`,
  prontosNo: (modo) => `ready in ${modo}`,
  descartar: 'Discard',
  cravarOs: (n) => `Submit all ${n}`,
  minimo: (min) => `min. ${min}`,
  quantas: 'how many?',
  chzApostados: (v) => `${v} CHZ bet`,
  pimentinhasNoJogo: (n) => `${n} Pimentinhas on this game`,
  prontoPraCravar: 'Ready to submit',

  maisGol: (time) => `One more goal for ${time}`,
  menosGol: (time) => `One less goal for ${time}`,
  golsDe: (time) => `${time} goals`,

  meusTitulo: 'My predictions',
  meusSemLogin: 'Sign in with Discord to see your predictions.',
  meusVazio: 'No predictions this round yet. Start with the scoreboard up top.',
  meusCaption: 'Your predictions this round',
  colJogo: 'Game',
  colPlacar: 'Score',
  colEmJogo: 'At stake',
  colSituacao: 'Status',
  nPimentinhas: (n) => `${n} Pimentinhas`,
  soGratis: 'Free only',
  daPraMudar: 'Can still change',

  rankingTextoRodada: 'Palpito Free points this round.',
  rankingTextoGeral: 'Total across all rounds.',
  rankingTitulo: "Who's doing well",
  tipoRanking: 'Leaderboard type',
  abaRodadaN: (n) => `Round ${n}`,
  abaRodada: 'Round',
  abaGeral: 'Overall',
  rankingSemLogin: "Sign in with Discord to see the community's leaderboard.",
  rankingVazio: 'Nobody has scored yet. Points come in when the games end.',
  colTorcedor: 'Fan',
  colExatos: 'Exact',
  colVencedor: 'Winner',
  colPontos: 'Points',
  voce: 'you',
  rankingTotal: (n) => `${n} fans on the leaderboard. On Discord, /ranking shows the full list.`,

  cartEtapa1: 'Pick the account in MetaMask.',
  cartEtapa2: "Now sign the message in MetaMask. It doesn't move any CHZ.",
  cartSemLogin: 'Sign in with Discord first.',
  cartOk: 'All set. Deposits from the verified wallet go to your balance.',
  cartSemMetamask: 'Open this site in the MetaMask app browser, or install the extension on your computer.',
  cartPronto: 'One click to connect and one signature to prove the wallet is yours.',
  cartTexto: 'To bet and withdraw CHZ, the wallet has to be yours. The team never asks for your recovery phrase.',
  cartTitulo: 'Your CHZ wallet',
  esperandoMetamask: 'Waiting for MetaMask…',
  esperandoAssinatura: 'Waiting for the signature…',
  verificarOutra: 'Verify another wallet',
  verificarCarteira: 'Verify wallet',
  cartOutraSemMetamask: 'To verify another one, open the site in the MetaMask app or install the extension. ',
  cartCorretora: "Exchange or Socios app addresses won't work: you can't sign with them.",
  cartNoPerfil: 'Wallets on your profile',
  nenhumaAinda: 'None yet.',
  entraPraVer: 'Sign in to see yours.',
  verificada: 'Verified',
  naoVerificada: 'Not verified',
  confirmarRemocao: 'Confirm removal',
  remover: 'Remove',

  perguntas: [
    ['How long can I predict?', "Until each game's kickoff. You can change it until then, except when there are already Pimentinhas or CHZ on the game: then the score is locked."],
    ['What if the game is postponed?', 'The Pimentinhas and CHZ on that game come back to you automatically.'],
    ["My CHZ deposit didn't arrive.", 'Check that it came from the verified wallet. On Discord, the CHZ panel has "Confirmar depósito" (confirm deposit); if that doesn\'t fix it, open a ticket.'],
  ],
  regrasGratis: 'Free',
  regrasPimentinhas: 'Pimentinhas',
  regrasChz: 'CHZ/Fan Token',
  erroNada: 'nothing',
  erroPerdePimentinhas: 'you lose the Pimentinhas',
  erroPerdeChz: 'you lose the CHZ',
  regrasTexto: 'One score counts for all three modes. What changes is what you put at stake.',
  regrasTitulo: "What each hit's worth",
  placarExato: 'exact score',
  soVencedor: 'winner only',
  errou: (x) => `Wrong: ${x}.`,
  duvida: 'Still have questions?',
  ajuda: 'On Discord, /ajuda explains the rest.',

  iphoneComo: 'On iPhone: tap Share, then "Add to Home Screen". Open Palpito from there to turn on alerts.',
  iphoneAria: 'How to turn on alerts on iPhone',
  avisosDesligados: 'Phone alerts turned off.',
  semPermissao: "No permission to send notifications. Allow notifications for this site in your browser's settings.",
  pushIndisponivel: "The bot isn't offering alerts right now. Try again later.",
  avisosLigadosMsg: "Done! You'll get an alert when a game is about to start without your prediction.",
  falhaAvisos: "Couldn't turn on alerts.",
  desligarAvisos: 'Turn off phone alerts',
  avisarCelular: 'Alert me on my phone before games',
  avisosLigados: 'Alerts on',
  avisos: 'Alerts',

  dataADefinir: 'Date TBD',
  semData: 'No date',
  agora: 'now',

  demoNome: 'Fan (example)',
};

export const TEXTOS: Record<Idioma, Textos> = { pt, en };

/* ------------------------------------------------------------ Idioma atual */

let atual: Idioma | null = null;

function lerCookie(): Idioma | null {
  try {
    const m = document.cookie.match(/(?:^|;\s*)palpito\.idioma=([^;]*)/);
    const v = m ? decodeURIComponent(m[1]) : null;
    return v === 'pt' || v === 'en' ? v : null;
  } catch {
    return null;
  }
}

/** Cookie do site principal; sem ele, o idioma do navegador (en* → inglês). */
export function detectarIdioma(): Idioma {
  if (typeof document === 'undefined') return 'pt';
  const c = lerCookie();
  if (c) return c;
  try {
    return (navigator.language || '').toLowerCase().startsWith('en') ? 'en' : 'pt';
  } catch {
    return 'pt';
  }
}

/** Idioma em uso agora (para código fora do React, como a API). */
export function idiomaAtual(): Idioma {
  if (typeof document === 'undefined') return 'pt';
  return (atual ??= detectarIdioma());
}

export const textosAgora = () => TEXTOS[idiomaAtual()];

/** Grava a escolha no mesmo cookie do site principal e marca o <html lang>. */
export function gravarIdioma(i: Idioma) {
  atual = i;
  if (typeof document === 'undefined') return;
  try {
    document.cookie = `${COOKIE}=${i}; path=/; max-age=31536000; samesite=lax`;
  } catch {
    /* cookies bloqueados */
  }
  aplicarLang(i);
}

export function aplicarLang(i: Idioma) {
  if (typeof document !== 'undefined') document.documentElement.lang = TEXTOS[i].langHtml;
}

/* ------------------------------------------------------------ Erros da API */

const ERROS_EN: Record<string, string> = {
  nao_autenticado: 'Sign in with Discord to predict.',
  token_invalido: 'Your session expired. Sign in with Discord again.',
  token_ausente: 'Sign in with Discord to predict.',
  rodada_fechada: 'This round is no longer open.',
  placar_invalido: 'Invalid score. Use numbers from 0 to 20.',
  valor_invalido: 'Invalid amount.',
  nao_membro: 'You need to be in the Discord server to predict.',
  bot_nao_pronto: 'The bot is starting up. Try again in a few seconds.',
  discord_indisponivel: "Couldn't reach Discord. Try again.",
  inscricao_invalida: 'Invalid alert subscription. Try turning alerts on again.',
  push_indisponivel: 'Notifications are unavailable right now.',
  interno: 'Something went wrong on our side. Try again in a moment.',
  manutencao: 'The bot is under maintenance. Try again soon.',
  bot_offline: "Couldn't reach the bot right now. Try again in a moment.",
};

/** Mensagens exatas conhecidas (quando um código cobre textos diferentes). */
const MENSAGENS_EN: Record<string, string> = {
  'Informe um número inteiro de pimentinhas (pontos).': 'Enter a whole number of Pimentinhas (points).',
  'O valor precisa ser maior que zero.': 'The amount must be greater than zero.',
  'Valor em CHZ inválido.': 'Invalid CHZ amount.',
};

/** Em inglês, troca a mensagem do bot pela versão em inglês do código; senão, mantém a original. */
export function traduzirErro(code: string | undefined, message: string, idioma: Idioma = idiomaAtual()): string {
  if (idioma === 'pt') return message;
  if (MENSAGENS_EN[message]) return MENSAGENS_EN[message];
  if (message === pt.respostaInvalida) return en.respostaInvalida;
  if (message === pt.algoErrado) return en.algoErrado;
  if (code && ERROS_EN[code]) {
    // valor_invalido com mensagem específica (ex.: limites de CHZ) fica no original.
    if (code === 'valor_invalido' && message && !MENSAGENS_EN[message]) return message;
    return ERROS_EN[code];
  }
  return message;
}
