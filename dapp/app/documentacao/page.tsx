import type { Metadata } from "next";
import { Pagina, Abertura } from "@/components/comunidade/Base";
import { ListaComandos } from "@/components/documentacao/ListaComandos";

/* Documentação completa do Palpito: como tudo funciona, todos os comandos e o manual da equipe. */

export const metadata: Metadata = {
  title: "Documentação · Palpito",
  description: "Como funciona o Palpito: palpites, pontuação, pontos, comunidade, CHZ, site e todos os comandos do bot.",
};

const SECOES = [
  { id: "comecando", titulo: "Começando" },
  { id: "palpitar", titulo: "Como palpitar" },
  { id: "pontuacao", titulo: "Pontuação" },
  { id: "pontos", titulo: "Pontos, loja e temporadas" },
  { id: "comunidade", titulo: "Comunidade" },
  { id: "jogos", titulo: "Eventos, quiz e bingo" },
  { id: "chz", titulo: "CHZ e carteira" },
  { id: "site", titulo: "O site" },
  { id: "comandos", titulo: "Todos os comandos" },
  { id: "equipe", titulo: "Manual da equipe" },
  { id: "privacidade", titulo: "Privacidade e segurança" },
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
  return (
    <Pagina>
      <Abertura
        titulo="Documentação"
        sub="Tudo o que o Palpito faz, como funciona cada parte e todos os comandos do bot. Para as mudanças recentes, veja as novidades."
      >
        <div className="mt-6 flex flex-wrap gap-3">
          <a href="#comandos" className="rounded-md bg-[#F7B731] px-4 py-2 text-sm font-semibold text-[#05110C] transition hover:bg-[#ffc94d]">Ver todos os comandos</a>
          <a href="/novidades" className="rounded-md px-4 py-2 text-sm font-semibold text-[#F2EFE6] ring-1 ring-white/20 transition hover:ring-white/40">Novidades</a>
        </div>
      </Abertura>

      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-10 px-5 py-14 sm:px-8 lg:grid-cols-[13rem_minmax(0,1fr)]">
        <nav aria-label="Seções da documentação" className="min-w-0 lg:sticky lg:top-24 lg:self-start">
          <ol className="flex gap-4 overflow-x-auto pb-2 text-sm text-[#8A9A90] [scrollbar-width:none] lg:flex-col lg:gap-2.5 lg:overflow-visible">
            {SECOES.map((s) => (
              <li key={s.id} className="shrink-0">
                <a href={`#${s.id}`} className="transition-colors hover:text-[#F2EFE6]">{s.titulo}</a>
              </li>
            ))}
          </ol>
        </nav>

        <div className="min-w-0 max-w-3xl">
          <Bloco id="comecando" titulo="Começando">
            <p>
              O <strong>Palpito</strong> é o bot de palpites do Brasileirão da comunidade no Discord. A cada rodada ele publica os jogos, você crava o placar antes do apito e ganha pontos quando acerta. Os pontos valem na loja, no bingo, nas Pimentinhas e nos duelos.
            </p>
            <ul>
              <li>Tudo começa no canal da rodada, na mensagem <strong>PALPITES — Nª RODADA</strong>, ou no site em <a className="underline" href="/palpites">/palpites</a> com a sua conta do Discord.</li>
              <li><C>/ajuda</C> no Discord mostra este manual em partes; <C>/perfil</C> mostra como você está indo.</li>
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
                [<>💰 Palpito CHZ/Fan Token</>, <>Aposta em CHZ na Chiliz Chain, com carteira verificada. Comando: <C>/chz apostar</C>.</>],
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
            <ol className="list-decimal space-y-2 pl-5">
              <li><strong>Verifique sua carteira (uma vez):</strong> no site de palpites, entre com o Discord, vá em Minha carteira, conecte a MetaMask e assine a mensagem. A assinatura não move fundos.</li>
              <li><strong>Deposite</strong> CHZ da carteira verificada para o endereço mostrado no painel CHZ. Para acelerar, use Confirmar depósito com o hash da transação.</li>
              <li><strong>Aposte</strong> pelo botão 💰 da rodada ou <C>/chz apostar</C>.</li>
              <li><strong>Saque</strong> com <C>/chz sacar</C>. A equipe paga na sua carteira verificada e avisa por DM.</li>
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
            <h3>Configuração inicial</h3>
            <ul>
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
        </div>
      </div>
    </Pagina>
  );
}
