import type { Metadata } from "next";
import { Pagina, Abertura } from "@/components/comunidade/Base";
import { ListaComandos } from "@/components/documentacao/ListaComandos";
import { idiomaAtual } from "@/lib/i18n/servidor";
import { SERVIDOR_OFICIAL } from "@/lib/links";

/* Documentação completa do Palpito: como tudo funciona, todos os comandos e o manual da equipe.
   O texto existe em português (ConteudoPt) e em inglês (ConteudoEn), com os mesmos ids de seção. */

const TEXTOS = {
  pt: {
    metaTitulo: "Documentação · Palpito",
    metaDescricao: "Como funciona o Palpito: palpites, pontuação, pontos, comunidade, CHZ, site e todos os comandos do bot.",
    titulo: "Documentação",
    sub: "Tudo o que o Palpito faz, como funciona cada parte e todos os comandos do bot. Para as mudanças recentes, veja as novidades.",
    verComandos: "Ver todos os comandos",
    novidades: "Novidades",
    navegacao: "Seções da documentação",
  },
  en: {
    metaTitulo: "Documentation · Palpito",
    metaDescricao: "How Palpito works: predictions, scoring, points, community, CHZ, the site and every bot command.",
    titulo: "Documentation",
    sub: "Everything Palpito does, how each part works and every bot command. For recent changes, see what's new.",
    verComandos: "See all commands",
    novidades: "What's new",
    navegacao: "Documentation sections",
  },
};

export async function generateMetadata(): Promise<Metadata> {
  const t = TEXTOS[idiomaAtual()];
  return { title: t.metaTitulo, description: t.metaDescricao };
}

const SECOES = [
  { id: "comecando", titulo: "Começando", en: "Getting started" },
  { id: "palpitar", titulo: "Como palpitar", en: "How to predict" },
  { id: "pontuacao", titulo: "Pontuação", en: "Scoring" },
  { id: "pontos", titulo: "Pontos, loja e temporadas", en: "Points, shop and seasons" },
  { id: "comunidade", titulo: "Comunidade", en: "Community" },
  { id: "jogos", titulo: "Eventos, quiz e bingo", en: "Events, quiz and bingo" },
  { id: "chz", titulo: "CHZ e carteira", en: "CHZ and wallet" },
  { id: "site", titulo: "O site", en: "The site" },
  { id: "comandos", titulo: "Todos os comandos", en: "All commands" },
  { id: "equipe", titulo: "Manual da equipe", en: "Staff manual" },
  { id: "privacidade", titulo: "Privacidade e segurança", en: "Privacy and security" },
];

function C({ children }: { children: React.ReactNode }) {
  return <code className="rounded bg-white/[0.06] px-1.5 py-0.5 text-[0.92em] text-[#F7B731]">{children}</code>;
}
function Bloco({ id, titulo, children }: { id: string; titulo: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-28 border-t border-white/[0.08] py-12 first:border-t-0 first:pt-0">
      <h2 className="font-[family-name:var(--fonte-titulo)] text-4xl font-black leading-none">{titulo}</h2>
      <div className="mt-6 space-y-4 leading-relaxed text-[#C0CAC3] [&_h3]:mt-8 [&_h3]:font-semibold [&_h3]:text-[#F2EFE6] [&_li]:pl-1 [&_strong]:text-[#F2EFE6] [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-5">
        {children}
      </div>
    </section>
  );
}
function Tabela({ linhas, cab }: { cab: [string, string]; linhas: [React.ReactNode, React.ReactNode][] }) {
  return (
    <div className="overflow-x-auto rounded-2xl ring-1 ring-white/[0.08]">
      <table className="w-full text-left text-sm">
        <thead className="bg-[#0A1C15] text-[#F2EFE6]">
          <tr>
            <th className="px-4 py-3 font-semibold">{cab[0]}</th>
            <th className="px-4 py-3 font-semibold">{cab[1]}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/[0.06]">
          {linhas.map((l, i) => (
            <tr key={i}>
              <td className="px-4 py-3 align-top text-[#F2EFE6]">{l[0]}</td>
              <td className="px-4 py-3 align-top">{l[1]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function DocumentacaoPage() {
  const idioma = idiomaAtual();
  const t = TEXTOS[idioma];
  return (
    <Pagina>
      <Abertura titulo={t.titulo} sub={t.sub}>
        <div className="mt-6 flex flex-wrap gap-3">
          <a href="#comandos" className="rounded-md bg-[#F7B731] px-4 py-2 text-sm font-semibold text-[#05110C] transition hover:bg-[#ffc94d]">{t.verComandos}</a>
          <a href="/novidades" className="rounded-md px-4 py-2 text-sm font-semibold text-[#F2EFE6] ring-1 ring-white/20 transition hover:ring-white/40">{t.novidades}</a>
        </div>
      </Abertura>

      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-10 px-5 py-14 sm:px-8 lg:grid-cols-[13rem_minmax(0,1fr)]">
        <nav aria-label={t.navegacao} className="min-w-0 lg:sticky lg:top-24 lg:self-start">
          <ol className="flex gap-4 overflow-x-auto pb-2 text-sm text-[#8A9A90] [scrollbar-width:none] lg:flex-col lg:gap-2.5 lg:overflow-visible">
            {SECOES.map((s) => (
              <li key={s.id} className="shrink-0">
                <a href={`#${s.id}`} className="transition-colors hover:text-[#F2EFE6]">{idioma === "en" ? s.en : s.titulo}</a>
              </li>
            ))}
          </ol>
        </nav>

        <div className="min-w-0 max-w-3xl">{idioma === "en" ? <ConteudoEn /> : <ConteudoPt />}</div>
      </div>
    </Pagina>
  );
}

/* ------------------------------------------------------------------ português */
function ConteudoPt() {
  return (
    <>
      <Bloco id="comecando" titulo="Começando">
        <p>
          O <strong>Palpito</strong> é o bot de palpites do Brasileirão da comunidade no Discord. A cada rodada ele publica os jogos, você crava o placar antes do apito e ganha pontos quando acerta. Os pontos valem na loja, no bingo, nas Pimentinhas e nos duelos.
        </p>
        <ul>
          <li>Tudo começa no canal da rodada, na mensagem <strong>PALPITES — Nª RODADA</strong>, ou no site em <a className="underline" href="/palpites">/palpites</a> com a sua conta do Discord.</li>
          <li><C>/ajuda</C> no Discord mostra este manual em partes; <C>/perfil</C> mostra como você está indo.</li>
          <li>Dúvidas, suporte e novidades: <a className="underline" href={SERVIDOR_OFICIAL} target="_blank" rel="noopener noreferrer">servidor oficial do Palpito no Discord</a>.</li>
          <li><strong>Uma liga, vários servidores:</strong> o Palpito pode estar em qualquer servidor do Discord. Todos jogam a mesma rodada, com os mesmos pontos e o mesmo ranking; <C>/ranking tipo:Só deste servidor</C> mostra só quem é do seu servidor.</li>
          <li>Quer lembrete antes dos jogos? <C>/preferencias lembretes:True</C>.</li>
          <li><strong>Não gosta de comandos?</strong> Use a <strong>Central do Palpito</strong>, a mensagem fixa com botões no servidor: perfil, missões, coringa, duelo, ligas, bolão, time, lembretes e indicação, tudo com um toque.</li>
        </ul>
      </Bloco>

      <Bloco id="palpitar" titulo="Como palpitar">
        <p>A mensagem da rodada tem três botões. O placar que você crava vale para os três modos.</p>
        <Tabela
          cab={["Modo", "Como funciona"]}
          linhas={[
            [<>⚽ Palpito Grátis</>, <>Só o placar. Acertou, ganha pontos. Comando: <C>/palpite</C>.</>],
            [<>🌶️ Palpito Pimentinhas</>, <>Você coloca pontos da carteira no palpite. Acertou, recebe multiplicado; errou, perde o que colocou. Comando: <C>/pimentinhas</C>.</>],
            [<>💰 Palpito CHZ/Fan Token</>, <>Aposta em CHZ na Chiliz Chain, com carteira verificada. <strong>Só no site de palpites</strong> (aba CHZ/Fan Token dos jogos).</>],
          ]}
        />
        <ul>
          <li><strong>Prazo:</strong> cada jogo fecha no apito inicial. Se o jogo for remarcado, o bot ajusta o horário sozinho.</li>
          <li><strong>Editar:</strong> toque em Palpito Grátis de novo e escolha o jogo, ou use <C>/meus-palpites</C>. Com aposta paga no jogo, o placar fica travado.</li>
          <li><strong>Pelo site:</strong> dá para cravar vários jogos de uma vez, nos três modos.</li>
          <li><strong>Jogo adiado ou cancelado:</strong> é anulado e as apostas voltam automaticamente.</li>
          <li><strong>Jogo coringa:</strong> com <C>/coringa</C> você escolhe um jogo da rodada; o que seu palpite render nele entra de novo na carteira.</li>
        </ul>
      </Bloco>

      <Bloco id="pontuacao" titulo="Pontuação">
        <Tabela
          cab={["Acerto", "Quanto vale (padrão atual)"]}
          linhas={[
            ["🎯 Placar exato", "3 pontos no Grátis · Pimentinhas devolvem 3× o que você colocou"],
            ["✅ Vencedor ou empate", "1 ponto no Grátis · Pimentinhas devolvem 2×"],
            ["❌ Erro", "0 ponto · nas Pimentinhas você perde o que colocou"],
          ]}
        />
        <p>
          A equipe pode ajustar esses valores; os números do momento aparecem no <C>/ajuda</C>, tema Pontuação. Os resultados são conferidos sozinhos a cada 30 minutos e publicados no canal de resultados quando a rodada termina. <C>/ranking</C> mostra o ranking de palpiteiros e <C>/tendencia</C> mostra o que a comunidade palpitou em cada jogo.
        </p>
      </Bloco>

      <Bloco id="pontos" titulo="Pontos, loja e temporadas">
        <ul>
          <li><strong>Como ganhar:</strong> palpites, eventos, quiz, bingo, relâmpago, missões, duelos, coringa, bolão da temporada e indicações.</li>
          <li><C>/meus-pontos</C> mostra seu saldo · <C>/rank-pontos</C> o ranking · <C>/enviar-pontos</C> transfere para outra pessoa.</li>
          <li><strong>Loja:</strong> <C>/loja abrir</C> mostra os itens. Guarde o código da compra. Se o item for um cargo e a entrega falhar, os pontos voltam sozinhos.</li>
          <li><strong>Temporadas:</strong> a cada 6 meses os pontos zeram e começa uma temporada nova. O pódio de cada uma fica no <a className="underline" href="/hall-da-fama">hall da fama</a>; <C>/season-pontos</C> mostra as suas.</li>
        </ul>
      </Bloco>

      <Bloco id="comunidade" titulo="Comunidade">
        <h3>Perfil, conquistas e sequência</h3>
        <ul>
          <li><C>/perfil</C> mostra pontos, posição, palpites, placares exatos, eventos, quiz, bingo, duelos e temporadas passadas.</li>
          <li><C>/conquistas</C> lista as 25 conquistas e quanto falta para cada uma.</li>
          <li><strong>Sequência:</strong> dias seguidos em que você palpitou, foi a um evento, jogou quiz, bingo, relâmpago ou duelo. Comandos soltos não contam.</li>
          <li><C>/preferencias perfil-no-site:True</C> cria sua página pública no site, com gráfico, conquistas e uma imagem pronta para postar.</li>
        </ul>
        <h3>Missões da semana</h3>
        <p><C>/missoes</C> mostra três missões que renovam toda segunda. Cada missão feita vale pontos (padrão 30) e completar as três dá o mesmo valor de bônus. Os pontos são resgatados no botão da própria mensagem.</p>
        <h3>Ligas e duelos</h3>
        <ul>
          <li><C>/liga criar</C> gera um código; os amigos entram com <C>/liga entrar</C>. O ranking da liga soma os pontos de palpite a partir da rodada em que ela foi criada.</li>
          <li><C>/duelo desafiar</C> aposta pontos contra outra pessoa na rodada aberta. Os pontos só saem quando o desafio é aceito. Vale a rodada inteira; quem fizer mais pontos de palpite leva o dobro, e empate devolve. Desafio sem resposta expira quando a rodada fecha.</li>
        </ul>
        <h3>Relâmpago, bolão e torcidas</h3>
        <ul>
          <li><strong>Relâmpago:</strong> perguntas rápidas com botões durante os jogos. O voto não pode ser trocado; quem acertar ganha os pontos anunciados.</li>
          <li><C>/bolao-temporada palpitar</C>: campeão, quatro rebaixados e artilheiro, até a equipe fechar. Paga no fim do campeonato (padrão: 100 pelo campeão, 30 por rebaixado, 100 pelo artilheiro).</li>
          <li><C>/meu-time</C> escolhe seu time; <C>/torcidas</C> compara as torcidas pela média de pontos de palpite por torcedor (mínimo de dois torcedores).</li>
        </ul>
        <h3>Indicação e resumo semanal</h3>
        <ul>
          <li>Entrou por convite? <C>/indicacao quem-me-indicou</C> até 14 dias depois de entrar. Quando você palpitar em 3 rodadas, quem te convidou ganha 50 pts e você ganha 25. A conta do Discord precisa ter 30 dias ou mais.</li>
          <li>Toda segunda sai o resumo da semana: quem mais somou pontos, a maior zebra, o placar que quase ninguém cravou, a torcida da rodada e as conquistas novas.</li>
        </ul>
        <h3>Central do Palpito (sem comandos)</h3>
        <p>A mensagem fixa com botões faz tudo isso sem digitar nada, inclusive palpitar: toque em <strong>⚽ Palpitar</strong>, escolha o jogo e digite o placar (e, se quiser, as Pimentinhas no mesmo formulário). As respostas aparecem só para quem tocou.</p>
        <h3>Rei da rodada e divisões</h3>
        <ul>
          <li><strong>Rei da rodada:</strong> quem fizer mais pontos de palpite na rodada ganha coroa 👑 nos rankings, o título “Rei da rodada”, um prêmio (padrão 50 pts) e, se a equipe configurar, um cargo até a rodada seguinte. Empate: todos são reis.</li>
          <li><C>/divisao</C>: Série A, B e C do mês. Contam os pontos de palpite dos jogos do mês. No fim do mês, os 3 primeiros de cada série sobem e os 3 últimos caem; o campeão de cada série ganha pontos. Quem palpita pela primeira vez entra na Série C.</li>
        </ul>
        <h3>Copa do servidor</h3>
        <p>Mata-mata entre membros. A equipe abre as inscrições; você entra pela Central (Copa → Quero participar) ou <C>/copa ver</C>. Em cada fase você enfrenta uma pessoa: passa quem fizer mais pontos de palpite na rodada daquela fase (empate: mais placares exatos). Se a chave não fechar, algumas pessoas sorteadas passam de folga na primeira fase.</p>
        <h3>Loja de visuais</h3>
        <p><C>/visuais</C> vende <strong>títulos</strong> (aparecem no perfil), <strong>molduras</strong> (cor da borda no site e na imagem do perfil), <strong>selos</strong> (emoji ao lado do nome nos rankings) e <strong>cores do nome</strong> (cargos cadastrados pela equipe). Comprou, é seu para sempre: troque entre os seus itens quando quiser.</p>
        <h3>Álbum de figurinhas</h3>
        <ul>
          <li><C>/album</C>: cada time do campeonato tem 3 figurinhas (⚪ Escudo, 🔵 Torcida, 🟡 Lenda) e há 5 especiais do Palpito.</li>
          <li>Pacotes de 3 figurinhas: um de boas-vindas, um por rodada com 5 palpites ou mais, um por semana de missões completa e um por conquista nova. Também dá para comprar (padrão 60 pts, até 5 por dia).</li>
          <li>Time completo: +25 pts. Álbum completo: +500 pts. Repetidas servem para trocar: você oferece uma repetida e pede uma figurinha da outra pessoa, que aceita ou recusa no canal em até 24h.</li>
        </ul>
        <h3>Seus números</h3>
        <ul>
          <li><C>/meus-numeros</C>: em quais times você mais acerta e mais erra o resultado.</li>
          <li><C>/comparar</C>: cara a cara com outra pessoa (rodadas que os dois jogaram, palpites iguais e duelos).</li>
          <li><C>/retrospectiva</C>: os melhores momentos da temporada, com imagem para postar no seu perfil do site.</li>
        </ul>
      </Bloco>

      <Bloco id="jogos" titulo="Eventos, quiz e bingo">
        <ul>
          <li><strong>Eventos:</strong> toque em <strong>Participar</strong> na mensagem do evento; mandar mensagens no canal também conta. <C>/evento participacao</C> mostra em quantos você já foi.</li>
          <li><strong>Quiz:</strong> cada pergunta aparece com botões; só a primeira resposta vale. No fim sai o ranking e a equipe distribui os pontos (pódio e participação).</li>
          <li><strong>Bingo:</strong> compre fichas pelos botões da mensagem do bingo. O sorteio é automático no horário marcado. <C>/bingo ver</C> e <C>/bingo minhas-fichas</C>. Se o bingo for cancelado, as fichas são devolvidas.</li>
        </ul>
      </Bloco>

      <Bloco id="chz" titulo="CHZ e carteira">
        <p>Desde 01/12/2026 o CHZ/Fan Token fica <strong>só no site de palpites</strong>. No Discord não há mais botão nem comandos de CHZ para os membros.</p>
        <ol className="list-decimal space-y-2 pl-5">
          <li><strong>Verifique sua carteira (uma vez):</strong> no site de palpites, entre com o Discord, vá em Minha carteira, conecte a MetaMask e assine a mensagem. A assinatura não move fundos.</li>
          <li><strong>Deposite</strong> CHZ da carteira verificada para o endereço mostrado em <strong>Conta CHZ</strong>, no site. Para acelerar, cole o hash da transação em Confirmar.</li>
          <li><strong>Aposte</strong> na aba CHZ/Fan Token dos jogos, no site.</li>
          <li><strong>Saque</strong> em Conta CHZ. A equipe paga na sua carteira verificada e avisa por DM.</li>
        </ol>
        <p>⚠️ Não envie de corretora nem do app Socios: o bot reconhece o depósito pela carteira de origem. Ninguém da equipe vai pedir senha ou frase de recuperação.</p>
      </Bloco>

      <Bloco id="site" titulo="O site">
        <Tabela
          cab={["Página", "O que tem"]}
          linhas={[
            [<a key="a" className="underline" href="/palpites">Palpites</a>, "Palpitar nos três modos, carteira, ranking e regras, com a conta do Discord."],
            [<a key="b" className="underline" href="/rodada">Rodada ao vivo</a>, "Placar dos jogos, divisão dos palpites da comunidade e líderes da rodada."],
            [<a key="c" className="underline" href="/estatisticas">Estatísticas</a>, "Mais ativos, top pontos, eventos, palpiteiros, quiz e uso do bot."],
            [<a key="d" className="underline" href="/hall-da-fama">Hall da fama</a>, "Pódio de cada temporada e os recordes da comunidade."],
            [<a key="e" className="underline" href="/agenda">Agenda</a>, "Próximos jogos e sorteios, com botão para o calendário do celular."],
            [<a key="h" className="underline" href="/divisoes">Divisões</a>, "Séries A, B e C do mês e os últimos reis da rodada."],
            [<a key="i" className="underline" href="/copa">Copa</a>, "Chaveamento da copa do servidor, com parciais da rodada."],
            [<a key="j" className="underline" href="/comparar">Comparar</a>, "Cara a cara entre dois perfis públicos."],
            ["Página da liga", "Ranking de uma liga em /liga/CÓDIGO. Só quem tem o código encontra."],
            [<a key="f" className="underline" href="/novidades">Novidades</a>, "Notas de cada atualização."],
            ["Perfil de membro", "Página pessoal de quem ativou em /preferencias, com título, moldura, números por time, retrospectiva e imagens para compartilhar."],
            ["App no celular", "No navegador do celular, “Adicionar à tela inicial” instala o Palpito. No site de palpites, o sino liga avisos de jogo começando sem palpite seu (no iPhone, só pelo app instalado)."],
            [<a key="g" className="underline" href="/equipe">Equipe</a>, "Só com login da equipe: relâmpago, anúncios, pontos da semana e backups."],
          ]}
        />
      </Bloco>

      <Bloco id="comandos" titulo="Todos os comandos">
        <p>Lista gerada do próprio bot. Comandos marcados como <strong>equipe</strong> só aparecem para quem tem permissão no servidor.</p>
        <ListaComandos />
      </Bloco>

      <Bloco id="equipe" titulo="Manual da equipe">
        <h3>Colocar o Palpito no seu servidor</h3>
        <ol className="list-decimal space-y-2 pl-5">
          <li>Use o botão <strong>Adicionar ao seu servidor</strong> na página inicial do site.</li>
          <li><C>/servidor canais palpites:#canal</C>: onde a rodada aparece. Opcional: <C>resultados</C>, <C>anuncios</C> (rei da rodada, divisões, copa e resumo) e <C>ao-vivo</C> (gols).</li>
          <li><C>/servidor cargos</C>: cargo marcado quando a rodada abre e cargo do Rei da rodada (deixe abaixo do cargo do bot).</li>
          <li><C>/setup-painel</C>: publica a Central do Palpito. A rodada aberta chega no canal em até 15 minutos; <C>/servidor publicar-rodada</C> publica na hora.</li>
        </ol>
        <p>Eventos, quiz, bingo, loja e tickets funcionam em qualquer servidor. Para eventos, quiz, relâmpago e bingo com prêmio darem pontos da liga, o servidor precisa ser <strong>parceiro</strong>: peça à equipe do Palpito no servidor oficial. CHZ/Fan Token, regras de pontuação, prêmios, copa e bolão são da liga e ficam com a equipe do servidor oficial.</p>
        <h3>Configuração inicial (servidor oficial)</h3>
        <ul>
          <li><C>/parceiros adicionar</C> e <C>/parceiros lista</C>: servidores parceiros da liga.</li>
          <li><C>/config canal-palpites</C>, <C>/config canal-resultados</C>, <C>/config auto-abrir-rodada</C> (abre às 8h, 14h e 20h) e <C>/config pontuacao</C>.</li>
          <li><C>/comunidade-config canal-resumo</C>: canal do resumo semanal (segunda, 12h).</li>
          <li><C>/equipe canais</C>: canal da equipe (relatório mensal e alertas), canal de backup (privado!) e canal de avisos ao vivo.</li>
          <li><C>/equipe premios</C>, <C>/equipe zebra</C>, <C>/equipe cargo-time</C> e <C>/comunidade-config bonus-sequencia</C>. Zebra e sequência vêm desligados.</li>
          <li><C>/setup-painel</C> publica a Central do Palpito (botões para tudo, sem comandos). Fixe a mensagem no canal.</li>
          <li><C>/config-jogos</C>: cargo e prêmio do Rei da rodada, tamanho e prêmios das divisões, preço do pacote do álbum, loja de visuais (abrir, fechar e cadastrar cores de nome) e regras antifraude. Os anúncios de rei, divisões e copa saem no canal do resumo semanal (a copa usa o canal escolhido em <C>/copa criar</C>).</li>
          <li><C>/copa criar</C> abre as inscrições, <C>/copa iniciar</C> sorteia o chaveamento e <C>/copa cancelar</C> encerra sem prêmio. As fases avançam sozinhas quando cada rodada termina.</li>
          <li>Loja: <C>/loja item-adicionar</C> e <C>/setup-loja</C>. Tickets: <C>/ticket config</C>, <C>/ticket tipo</C> e <C>/ticket setup</C>. Carteiras: <C>/setup-wallets</C>.</li>
        </ul>
        <h3>O que o bot faz sozinho</h3>
        <Tabela
          cab={["Quando", "O quê"]}
          linhas={[
            ["8h, 14h e 20h", "Abre a rodada nova (se ligado)."],
            ["De hora em hora", "Atualiza data e status dos jogos; anula adiados e devolve apostas."],
            ["A cada 30 min", "Confere resultados e publica a rodada encerrada; verifica alertas."],
            ["A cada 15 min", "Avisos de gol no canal ao vivo (só jogos com 3+ palpites; pausa se a cota da API estiver baixa)."],
            ["A cada 10 min", "Lembretes por DM; paga coringa, zebra e indicações."],
            ["A cada 5 min", "Acerta duelos de rodadas encerradas e expira desafios."],
            ["Diariamente, 4h", "Backup do banco (guarda 14; envia no canal de backup, se configurado)."],
            ["Segunda, 12h", "Resumo da semana no canal configurado."],
            ["Dia 1, 10h", "Relatório do mês anterior no canal da equipe."],
          ]}
        />
        <h3>Rotina do dia a dia</h3>
        <ul>
          <li>Rodadas: <C>/abrir-rodada</C>, <C>/fechar-rodada</C>, <C>/reabrir-rodada</C>, <C>/resultado</C>, <C>/reenviar-rodada</C>.</li>
          <li>Eventos: <C>/evento iniciar</C> e <C>/evento finalizar</C> (paga a participação); pontos extras pelo botão em <C>/evento detalhes</C>.</li>
          <li>Quiz: criados no painel <a className="underline" href="/quiz">/quiz</a>; no Discord <C>/quiz start</C> e <C>/quiz stop</C>.</li>
          <li>Relâmpago: <C>/relampago</C> ou pela página <a className="underline" href="/equipe">/equipe</a>. Depois de fechar, escolha a resposta certa e o bot paga.</li>
          <li>Bolão da temporada: <C>/bolao-temporada abrir</C> → <C>fechar</C> quando o campeonato começar → <C>resultado</C> no fim.</li>
          <li>Números: <C>/economia</C> (entrada e saída de pontos) e <C>/relatorio-mes</C> (crescimento e retenção).</li>
          <li>CHZ: fila de saques em <C>/chz admin saques</C>; depósito sem dono em <C>/chz admin depositos</C>.</li>
        </ul>
        <h3>Atualizar o bot e backups</h3>
        <ul>
          <li>Atualizações vão pelo <strong>Commit</strong> do app que já existe na Square Cloud. Um zip só com código nunca deve levar a pasta <C>data/</C>, que substituiria o banco.</li>
          <li>Os comandos novos são registrados sozinhos ao reiniciar.</li>
          <li>Backup na hora: <C>/equipe backup</C>. Para restaurar: descompacte o <C>.db.gz</C>, renomeie para <C>palpites.db</C> e coloque em <C>data/</C> com o bot parado.</li>
          <li><C>/modo-manutencao ligar</C> pausa comandos e rotinas durante uma troca (só o dono do bot).</li>
          <li>Detalhes técnicos (variáveis, rotas da API, estrutura do código) estão em <C>docs/DOCUMENTACAO.md</C> no repositório.</li>
        </ul>
      </Bloco>

      <Bloco id="privacidade" titulo="Privacidade e segurança">
        <ul>
          <li>As páginas públicas mostram só o nome e a foto do Discord. O perfil completo no site existe apenas para quem ativou, e sai do ar com <C>/preferencias perfil-no-site:False</C>.</li>
          <li>Lembretes por DM e avisos no celular só para quem ligou. Os avisos podem ser desligados no próprio sino do site.</li>
          <li>Contra contas falsas: duelos só entre contas do Discord com pelo menos 14 dias e no máximo 3 duelos entre as mesmas duas pessoas em 30 dias; indicação só vale se quem convidou já palpita. A equipe recebe alerta de transferências grandes entre as mesmas pessoas e de duelos sempre ganhos pelo mesmo lado.</li>
          <li>A equipe nunca pede senha, chave privada ou frase de recuperação.</li>
        </ul>
      </Bloco>
    </>
  );
}

/* ------------------------------------------------------------------ English */
function ConteudoEn() {
  return (
    <>
      <Bloco id="comecando" titulo="Getting started">
        <p>
          <strong>Palpito</strong> is the community&apos;s Brasileirão prediction bot on Discord. Every round it posts the matches, you call the score before kickoff and you earn points when you get it right. Points can be spent in the shop, at bingo, on Pimentinhas and in duels.
        </p>
        <p>The bot and its commands are in Portuguese. Commands are shown here exactly as you type them on Discord.</p>
        <p>
          <strong>One league, many servers:</strong> Palpito can be added to any Discord server. Everyone plays the same round, with the same points and the same leaderboard; <C>/ranking tipo:Só deste servidor</C> shows only the members of your server.
        </p>
        <ul>
          <li>It all starts in the round channel, in the <strong>PALPITES — Nª RODADA</strong> message, or on the site at <a className="underline" href="/palpites">/palpites</a> with your Discord account.</li>
          <li><C>/ajuda</C> on Discord shows this manual in parts; <C>/perfil</C> shows how you&apos;re doing.</li>
          <li>Questions, support and news: <a className="underline" href={SERVIDOR_OFICIAL} target="_blank" rel="noopener noreferrer">the official Palpito server on Discord</a>.</li>
          <li>Want a reminder before matches? <C>/preferencias lembretes:True</C>.</li>
          <li><strong>Not into commands?</strong> Use the <strong>Palpito Hub</strong>, the pinned message with buttons on the server: profile, missions, joker game, duel, leagues, season pool, team, reminders and referral, all one tap away.</li>
        </ul>
      </Bloco>

      <Bloco id="palpitar" titulo="How to predict">
        <p>The round message has three buttons. The score you call counts for all three modes.</p>
        <Tabela
          cab={["Mode", "How it works"]}
          linhas={[
            [<>⚽ Free</>, <>Just the score. Get it right, earn points. Command: <C>/palpite</C>.</>],
            [<>🌶️ Pimentinhas</>, <>You put points from your wallet on the prediction. Get it right and you get them back multiplied; get it wrong and you lose what you put in. Command: <C>/pimentinhas</C>.</>],
            [<>💰 CHZ/Fan Token</>, <>A bet in CHZ on the Chiliz Chain, with a verified wallet. <strong>Only on the predictions site</strong> (the games&apos; CHZ/Fan Token tab).</>],
          ]}
        />
        <ul>
          <li><strong>Deadline:</strong> each match closes at kickoff. If a match is rescheduled, the bot updates the time on its own.</li>
          <li><strong>Editing:</strong> tap the Free button again and pick the match, or use <C>/meus-palpites</C>. If you placed a paid bet on the match, the score is locked.</li>
          <li><strong>On the site:</strong> you can fill in several matches at once, in all three modes.</li>
          <li><strong>Postponed or cancelled match:</strong> it is voided and bets are refunded automatically.</li>
          <li><strong>Joker game:</strong> with <C>/coringa</C> you pick one match from the round; whatever your prediction earns there goes into your wallet a second time.</li>
        </ul>
      </Bloco>

      <Bloco id="pontuacao" titulo="Scoring">
        <Tabela
          cab={["Result", "What it's worth (current default)"]}
          linhas={[
            ["🎯 Exact score", "3 points in Free · Pimentinhas pay back 3× what you put in"],
            ["✅ Right winner or draw", "1 point in Free · Pimentinhas pay back 2×"],
            ["❌ Miss", "0 points · with Pimentinhas you lose what you put in"],
          ]}
        />
        <p>
          The staff can adjust these values; the current numbers are shown in <C>/ajuda</C>, under the Pontuação topic. Results are checked automatically every 30 minutes and posted in the results channel when the round ends. <C>/ranking</C> shows the predictor ranking and <C>/tendencia</C> shows what the community predicted for each match.
        </p>
      </Bloco>

      <Bloco id="pontos" titulo="Points, shop and seasons">
        <ul>
          <li><strong>How to earn:</strong> predictions, events, quiz, bingo, flash predictions, missions, duels, joker game, season pool and referrals.</li>
          <li><C>/meus-pontos</C> shows your balance · <C>/rank-pontos</C> the ranking · <C>/enviar-pontos</C> sends points to someone else.</li>
          <li><strong>Shop:</strong> <C>/loja abrir</C> shows the items. Keep your purchase code. If the item is a role and delivery fails, the points are refunded automatically.</li>
          <li><strong>Seasons:</strong> every 6 months points reset to zero and a new season begins. Each season&apos;s podium stays in the <a className="underline" href="/hall-da-fama">Hall of fame</a>; <C>/season-pontos</C> shows yours.</li>
        </ul>
      </Bloco>

      <Bloco id="comunidade" titulo="Community">
        <h3>Profile, achievements and streak</h3>
        <ul>
          <li><C>/perfil</C> shows points, position, predictions, exact scores, events, quiz, bingo, duels and past seasons.</li>
          <li><C>/conquistas</C> lists the 25 achievements and how close you are to each one.</li>
          <li><strong>Streak:</strong> consecutive days on which you made a prediction or took part in an event, quiz, bingo, flash prediction or duel. Other commands on their own don&apos;t count.</li>
          <li><C>/preferencias perfil-no-site:True</C> creates your public page on the site, with a chart, achievements and an image ready to share.</li>
        </ul>
        <h3>Weekly missions</h3>
        <p><C>/missoes</C> shows three missions that refresh every Monday. Each completed mission is worth points (30 by default), and completing all three earns a bonus of the same amount. You claim the points with the button on the message itself.</p>
        <h3>Leagues and duels</h3>
        <ul>
          <li><C>/liga criar</C> generates a code; friends join with <C>/liga entrar</C>. The league ranking adds up prediction points from the round in which the league was created.</li>
          <li><C>/duelo desafiar</C> bets points against another person in the open round. Points only leave your wallet once the challenge is accepted. It covers the whole round; whoever scores more prediction points takes double, and a draw refunds both. An unanswered challenge expires when the round closes.</li>
        </ul>
        <h3>Flash predictions, season pool and fan bases</h3>
        <ul>
          <li><strong>Flash predictions:</strong> quick questions with buttons during matches. Your vote can&apos;t be changed; whoever gets it right earns the announced points.</li>
          <li><C>/bolao-temporada palpitar</C>: champion, four relegated teams and top scorer, until the staff closes it. Pays out at the end of the championship (default: 100 for the champion, 30 per relegated team, 100 for the top scorer).</li>
          <li><C>/meu-time</C> sets your favorite team; <C>/torcidas</C> compares fan bases by average prediction points per fan (at least two fans).</li>
        </ul>
        <h3>Referrals and weekly recap</h3>
        <ul>
          <li>Joined through an invite? Use <C>/indicacao quem-me-indicou</C> within 14 days of joining. Once you&apos;ve predicted in 3 rounds, whoever invited you gets 50 pts and you get 25. Your Discord account must be at least 30 days old.</li>
          <li>Every Monday the weekly recap comes out: who added the most points, the biggest upset, the score almost nobody called, the fan base of the round and the new achievements.</li>
        </ul>
        <h3>Palpito Hub (no commands)</h3>
        <p>The pinned message with buttons does all of this without typing anything, including predicting: tap <strong>⚽ Palpitar</strong>, pick the match and type the score (and, if you like, Pimentinhas in the same form). Replies are only visible to whoever tapped.</p>
        <h3>Round King and divisions</h3>
        <ul>
          <li><strong>Round King:</strong> whoever scores the most prediction points in the round gets a 👑 crown in the rankings, the “Rei da rodada” title, a prize (50 pts by default) and, if the staff sets it up, a role until the next round. In a tie, everyone is king.</li>
          <li><C>/divisao</C>: the month&apos;s Série A, B and C. Prediction points from the month&apos;s matches count. At the end of the month, the top 3 in each division go up and the bottom 3 go down; each division&apos;s champion earns points. First-time predictors start in Série C.</li>
        </ul>
        <h3>Server Cup</h3>
        <p>A knockout between members. The staff opens sign-ups; you join through the Hub (Copa → Quero participar) or <C>/copa ver</C>. In each stage you face one person: whoever scores more prediction points in that stage&apos;s round goes through (tiebreaker: more exact scores). If the bracket doesn&apos;t fill up, a few randomly drawn people get a bye in the first stage.</p>
        <h3>Cosmetics shop</h3>
        <p><C>/visuais</C> sells <strong>titles</strong> (shown on your profile), <strong>frames</strong> (border color on the site and on your profile image), <strong>badges</strong> (an emoji next to your name in the rankings) and <strong>name colors</strong> (roles set up by the staff). Once you buy something, it&apos;s yours forever: switch between your items whenever you like.</p>
        <h3>Sticker album</h3>
        <ul>
          <li><C>/album</C>: every team in the championship has 3 stickers (⚪ Crest, 🔵 Fans, 🟡 Legend) and there are 5 Palpito specials.</li>
          <li>Packs of 3 stickers: one welcome pack, one per round with 5 or more predictions, one per completed week of missions and one per new achievement. You can also buy them (60 pts by default, up to 5 a day).</li>
          <li>Complete team: +25 pts. Complete album: +500 pts. Duplicates are for trading: you offer a duplicate and ask for a sticker from the other person, who accepts or declines in the channel within 24h.</li>
        </ul>
        <h3>Your numbers</h3>
        <ul>
          <li><C>/meus-numeros</C>: which teams you get the result right most often, and which ones you miss the most.</li>
          <li><C>/comparar</C>: head to head with another person (rounds you both played, matching predictions and duels).</li>
          <li><C>/retrospectiva</C>: the season&apos;s best moments, with an image to post on your site profile.</li>
        </ul>
      </Bloco>

      <Bloco id="jogos" titulo="Events, quiz and bingo">
        <ul>
          <li><strong>Events:</strong> tap <strong>Participar</strong> on the event message; sending messages in the channel counts too. <C>/evento participacao</C> shows how many you&apos;ve been to.</li>
          <li><strong>Quiz:</strong> each question appears with buttons; only your first answer counts. At the end the ranking comes out and the staff hands out the points (podium and participation).</li>
          <li><strong>Bingo:</strong> buy tickets with the buttons on the bingo message. The draw happens automatically at the scheduled time. <C>/bingo ver</C> and <C>/bingo minhas-fichas</C>. If the bingo is cancelled, tickets are refunded.</li>
        </ul>
      </Bloco>

      <Bloco id="chz" titulo="CHZ and wallet">
        <p>Since 12/01/2026, CHZ/Fan Token lives <strong>only on the predictions site</strong>. On Discord there are no more CHZ buttons or commands for members.</p>
        <ol className="list-decimal space-y-2 pl-5">
          <li><strong>Verify your wallet (once):</strong> on the predictions site, log in with Discord, go to Minha carteira (My wallet), connect MetaMask and sign the message. Signing does not move any funds.</li>
          <li><strong>Deposit</strong> CHZ from your verified wallet to the address shown in the <strong>CHZ account</strong> on the site. To speed things up, paste the transaction hash under Confirm.</li>
          <li><strong>Bet</strong> in the games&apos; CHZ/Fan Token tab on the site.</li>
          <li><strong>Withdraw</strong> in the CHZ account. The staff pays out to your verified wallet and lets you know by DM.</li>
        </ol>
        <p>⚠️ Don&apos;t send from an exchange or from the Socios app: the bot recognizes deposits by the sending wallet. Nobody on the staff will ever ask for your password or recovery phrase.</p>
      </Bloco>

      <Bloco id="site" titulo="The site">
        <Tabela
          cab={["Page", "What's there"]}
          linhas={[
            [<a key="a" className="underline" href="/palpites">Predictions</a>, "Predict in all three modes, wallet, ranking and rules, with your Discord account."],
            [<a key="b" className="underline" href="/rodada">Live round</a>, "Match scores, how the community's predictions are split and the round leaders."],
            [<a key="c" className="underline" href="/estatisticas">Stats</a>, "Most active, top points, events, predictors, quiz and bot usage."],
            [<a key="d" className="underline" href="/hall-da-fama">Hall of fame</a>, "Each season's podium and the community records."],
            [<a key="e" className="underline" href="/agenda">Schedule</a>, "Upcoming matches and draws, with a button to add them to your phone's calendar."],
            [<a key="h" className="underline" href="/divisoes">Divisions</a>, "The month's Série A, B and C and the latest Round Kings."],
            [<a key="i" className="underline" href="/copa">Server Cup</a>, "The Server Cup bracket, with live round scores."],
            [<a key="j" className="underline" href="/comparar">Compare</a>, "Head to head between two public profiles."],
            ["League page", "A league's ranking at /liga/CODE. Only people with the code can find it."],
            [<a key="f" className="underline" href="/novidades">What&apos;s new</a>, "Notes for every update."],
            ["Member profile", "A personal page for anyone who turned it on in /preferencias, with title, frame, numbers by team, season recap and images to share."],
            ["Phone app", "In your phone's browser, “Add to Home Screen” installs Palpito. On the predictions site, the bell turns on alerts for matches starting without your prediction (on iPhone, only from the installed app)."],
            [<a key="g" className="underline" href="/equipe">Staff</a>, "Staff login only: flash predictions, announcements, weekly points and backups."],
          ]}
        />
      </Bloco>

      <Bloco id="comandos" titulo="All commands">
        <p>This list is generated from the bot itself. Commands marked <strong>staff</strong> only show up for people with permission on the server.</p>
        <p className="rounded-xl bg-[#0A1C15] px-4 py-3 text-sm ring-1 ring-white/[0.08]">
          <strong>Note:</strong> the bot speaks Portuguese, so its commands, options and the descriptions below are in Portuguese. Type the commands exactly as shown.
        </p>
        <ListaComandos />
      </Bloco>

      <Bloco id="equipe" titulo="Staff manual">
        <h3>Add Palpito to your server</h3>
        <ol className="list-decimal space-y-2 pl-5">
          <li>Use the <strong>Add to your server</strong> button on the site&apos;s home page.</li>
          <li><C>/servidor canais palpites:#channel</C>: where the round is posted. Optional: <C>resultados</C> (results), <C>anuncios</C> (Round King, divisions, cup and weekly recap) and <C>ao-vivo</C> (live goals).</li>
          <li><C>/servidor cargos</C>: role pinged when the round opens and the Round King role (keep it below the bot&apos;s role).</li>
          <li><C>/setup-painel</C>: posts the Palpito Hub. The open round reaches the channel within 15 minutes; <C>/servidor publicar-rodada</C> posts it right away.</li>
        </ol>
        <p>Events, quizzes, bingo, the shop and tickets work in any server. For events, quizzes, flash predictions and bingo prizes to award league points, the server must be a <strong>partner</strong>: ask the Palpito staff on the official server. CHZ/Fan Token, scoring rules, prizes, the cup and the season pool belong to the league and are run by the official server&apos;s staff.</p>
        <h3>Initial setup (official server)</h3>
        <ul>
          <li><C>/parceiros adicionar</C> and <C>/parceiros lista</C>: the league&apos;s partner servers.</li>
          <li><C>/config canal-palpites</C>, <C>/config canal-resultados</C>, <C>/config auto-abrir-rodada</C> (opens at 8am, 2pm and 8pm) and <C>/config pontuacao</C>.</li>
          <li><C>/comunidade-config canal-resumo</C>: channel for the weekly recap (Monday, noon).</li>
          <li><C>/equipe canais</C>: staff channel (monthly report and alerts), backup channel (keep it private!) and live alerts channel.</li>
          <li><C>/equipe premios</C>, <C>/equipe zebra</C>, <C>/equipe cargo-time</C> and <C>/comunidade-config bonus-sequencia</C>. Upset and streak bonuses start turned off.</li>
          <li><C>/setup-painel</C> publishes the Palpito Hub (buttons for everything, no commands). Pin the message in the channel.</li>
          <li><C>/config-jogos</C>: Round King role and prize, division size and prizes, album pack price, cosmetics shop (open, close and register name colors) and anti-fraud rules. Round King, division and Server Cup announcements go to the weekly recap channel (the Server Cup uses the channel chosen in <C>/copa criar</C>).</li>
          <li><C>/copa criar</C> opens sign-ups, <C>/copa iniciar</C> draws the bracket and <C>/copa cancelar</C> ends it without prizes. Stages advance on their own when each round ends.</li>
          <li>Shop: <C>/loja item-adicionar</C> and <C>/setup-loja</C>. Tickets: <C>/ticket config</C>, <C>/ticket tipo</C> and <C>/ticket setup</C>. Wallets: <C>/setup-wallets</C>.</li>
        </ul>
        <h3>What the bot does on its own</h3>
        <Tabela
          cab={["When", "What"]}
          linhas={[
            ["8am, 2pm and 8pm", "Opens the new round (if turned on)."],
            ["Every hour", "Updates match dates and status; voids postponed matches and refunds bets."],
            ["Every 30 min", "Checks results and posts the finished round; checks alerts."],
            ["Every 15 min", "Goal alerts in the live channel (only matches with 3+ predictions; pauses if the API quota is running low)."],
            ["Every 10 min", "DM reminders; pays out joker games, upsets and referrals."],
            ["Every 5 min", "Settles duels from finished rounds and expires challenges."],
            ["Daily, 4am", "Database backup (keeps 14; posts to the backup channel, if set up)."],
            ["Monday, noon", "Weekly recap in the configured channel."],
            ["1st of the month, 10am", "Previous month's report in the staff channel."],
          ]}
        />
        <p className="text-sm">All times are Brasília time.</p>
        <h3>Day-to-day routine</h3>
        <ul>
          <li>Rounds: <C>/abrir-rodada</C>, <C>/fechar-rodada</C>, <C>/reabrir-rodada</C>, <C>/resultado</C>, <C>/reenviar-rodada</C>.</li>
          <li>Events: <C>/evento iniciar</C> and <C>/evento finalizar</C> (pays out participation); extra points with the button in <C>/evento detalhes</C>.</li>
          <li>Quiz: created in the <a className="underline" href="/quiz">/quiz</a> panel; on Discord, <C>/quiz start</C> and <C>/quiz stop</C>.</li>
          <li>Flash predictions: <C>/relampago</C> or from the <a className="underline" href="/equipe">/equipe</a> page. Once it closes, pick the right answer and the bot pays out.</li>
          <li>Season pool: <C>/bolao-temporada abrir</C> → <C>fechar</C> when the championship starts → <C>resultado</C> at the end.</li>
          <li>Numbers: <C>/economia</C> (points coming in and going out) and <C>/relatorio-mes</C> (growth and retention).</li>
          <li>CHZ: withdrawal queue in <C>/chz admin saques</C>; unclaimed deposits in <C>/chz admin depositos</C>.</li>
        </ul>
        <h3>Updating the bot and backups</h3>
        <ul>
          <li>Updates go through the <strong>Commit</strong> of the existing app on Square Cloud. A code-only zip must never include the <C>data/</C> folder, which would overwrite the database.</li>
          <li>New commands are registered automatically on restart.</li>
          <li>Backup on demand: <C>/equipe backup</C>. To restore: unzip the <C>.db.gz</C>, rename it to <C>palpites.db</C> and put it in <C>data/</C> with the bot stopped.</li>
          <li><C>/modo-manutencao ligar</C> pauses commands and routines during a swap (bot owner only).</li>
          <li>Technical details (variables, API routes, code structure) are in <C>docs/DOCUMENTACAO.md</C> in the repository.</li>
        </ul>
      </Bloco>

      <Bloco id="privacidade" titulo="Privacy and security">
        <ul>
          <li>Public pages only show your Discord name and avatar. The full profile on the site only exists for people who turned it on, and comes down with <C>/preferencias perfil-no-site:False</C>.</li>
          <li>DM reminders and phone alerts only go to people who turned them on. Alerts can be switched off with the bell on the site itself.</li>
          <li>Against fake accounts: duels only between Discord accounts at least 14 days old, with at most 3 duels between the same two people in 30 days; a referral only counts if the person who invited you already predicts. The staff gets alerts about large transfers between the same people and about duels always won by the same side.</li>
          <li>The staff will never ask for your password, private key or recovery phrase.</li>
        </ul>
      </Bloco>
    </>
  );
}
