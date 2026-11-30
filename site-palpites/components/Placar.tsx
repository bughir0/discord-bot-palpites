'use client';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Spotlight } from '@/components/ui/spotlight-new';
import { DotPattern } from '@/components/ui/dot-pattern';
import { Gols } from '@/components/Gols';
import { Escudo } from '@/components/Escudo';
import { DiscordIcon } from '@/components/Topo';
import { infoModo } from '@/lib/modos';
import { useIdioma, useT } from '@/lib/i18n';
import type { Textos } from '@/lib/textos';
import { bloqueioDoJogo, ehAtualizacao, jogoEmDestaque } from '@/lib/regras';
import { contagem, diaLongo, hora } from '@/lib/format';
import type { Estado, Modo, Partida } from '@/lib/types';
import { cn } from '@/lib/utils';

export type Envio = { partida: Partida; mandante: number; visitante: number; valor?: string };

/* Refletor quente de estádio, um pouco mais forte que o padrão. */
const LUZ = {
  gradientFirst: 'radial-gradient(68.54% 68.72% at 55.02% 31.46%, hsla(45, 100%, 88%, .13) 0, hsla(45, 90%, 60%, .045) 50%, hsla(45, 80%, 50%, 0) 80%)',
  gradientSecond: 'radial-gradient(50% 50% at 50% 50%, hsla(45, 100%, 88%, .08) 0, hsla(45, 90%, 60%, .025) 80%, transparent 100%)',
  gradientThird: 'radial-gradient(50% 50% at 50% 50%, hsla(45, 100%, 88%, .05) 0, hsla(45, 90%, 50%, .02) 80%, transparent 100%)',
};

export function Placar({
  estado,
  modo,
  carregando,
  enviando,
  aceso,
  onEnviar,
  onErro,
  onEntrar,
}: {
  estado: Estado | null;
  modo: Modo;
  carregando: boolean;
  enviando: number | null;
  aceso: number[];
  onEnviar: (e: Envio) => Promise<boolean>;
  onErro: (m: string) => void;
  onEntrar: () => void;
}) {
  const t = useT();
  const abertos = useMemo(
    () => (estado?.partidas ?? []).filter((p) => p.aberta).sort((a, b) => (a.dataIso ?? '').localeCompare(b.dataIso ?? '')),
    [estado],
  );
  // Jogo escolhido nas setas; sem escolha, mostra o próximo sem palpite.
  const [escolhido, setEscolhido] = useState<number | null>(null);
  const [direcao, setDirecao] = useState(1);
  const avancarDepois = useRef<number | null>(null);
  const jogo = abertos.find((p) => p.partidaId === escolhido) ?? jogoEmDestaque(estado);
  const indice = jogo ? abertos.findIndex((p) => p.partidaId === jogo.partidaId) : -1;

  // Depois de cravar aqui, o placar segura o mesmo jogo enquanto ele acende; só então passa ao próximo sem palpite.
  useEffect(() => {
    const id = avancarDepois.current;
    if (id !== null && !aceso.includes(id) && enviando === null) {
      const t = setTimeout(() => {
        avancarDepois.current = null;
        setDirecao(1);
        setEscolhido(null);
      }, 150);
      return () => clearTimeout(t);
    }
  }, [aceso, enviando]);

  const ir = (d: number) => {
    if (abertos.length < 2 || indice < 0) return;
    setDirecao(d);
    setEscolhido(abertos[(indice + d + abertos.length) % abertos.length].partidaId);
  };
  const enviarAqui = async (e: Envio) => {
    setEscolhido(e.partida.partidaId);
    const ok = await onEnviar(e);
    if (ok) avancarDepois.current = e.partida.partidaId;
  };

  return (
    <section id="topo" className="gramado relative overflow-hidden border-b border-linha">
      <Spotlight {...LUZ} duration={12} xOffset={60} />
      <div className="gutter relative mx-auto max-w-6xl pt-8 pb-10 sm:pt-12 sm:pb-12">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="font-titulo text-[clamp(2.6rem,6.5vw,4.25rem)] leading-[0.9] font-black tracking-[-0.01em]">
              {estado?.rodada ? t.tituloRodada(estado.rodada.numero) : t.tituloSemRodada}
            </h1>
            <p className="mt-3 max-w-[52ch] text-giz-2">{t.subtitulo}</p>
          </div>
          {estado && <Resumo estado={estado} />}
        </div>

        <div className="mt-7">
          {carregando ? (
            <div className="h-64 animate-pulse rounded-xl bg-campo-900" />
          ) : !estado ? (
            <PainelSemLogin onEntrar={onEntrar} />
          ) : !jogo ? (
            <Painel>
              <p className="px-6 py-12 text-center text-giz-2">{t.nenhumJogoAberto}</p>
            </Painel>
          ) : (
            <JogoEmDestaque
              key={jogo.partidaId}
              jogo={jogo}
              posicao={indice + 1}
              total={abertos.length}
              direcao={direcao}
              onIr={ir}
              modo={modo}
              estado={estado}
              enviando={enviando === jogo.partidaId}
              aceso={aceso.includes(jogo.partidaId)}
              onEnviar={enviarAqui}
              onErro={onErro}
            />
          )}
        </div>
      </div>
    </section>
  );
}

function Painel({ children, aceso = false }: { children: React.ReactNode; aceso?: boolean }) {
  return (
    <motion.div
      animate={{ boxShadow: aceso ? '0 0 0 1px rgba(247,183,49,0.7), 0 0 70px -10px rgba(247,183,49,0.5)' : '0 0 0 1px rgba(242,239,230,0.11), 0 30px 60px -30px rgba(0,0,0,0.85)' }}
      transition={{ duration: 0.25 }}
      className="relative overflow-hidden rounded-xl bg-black/60 backdrop-blur-sm"
    >
      <DotPattern width={6} height={6} cr={0.8} className="text-placar/[0.08] [mask-image:linear-gradient(to_bottom,black,transparent_85%)]" />
      <div className="relative">{children}</div>
    </motion.div>
  );
}

function PainelSemLogin({ onEntrar }: { onEntrar: () => void }) {
  const t = useT();
  return (
    <Painel>
      <div className="grid items-center gap-6 px-6 py-8 sm:grid-cols-[1fr_auto] sm:px-10">
        <div>
          <p className="led animate-acender text-[3.25rem] leading-none font-black sm:text-[4rem]">0 x 0</p>
          <p className="mt-3 max-w-[42ch] text-giz-2">{t.semLoginTexto}</p>
        </div>
        <button onClick={onEntrar} className="flex items-center justify-center gap-2 rounded-md bg-[#5865F2] px-5 py-3 font-semibold text-white transition hover:bg-[#4752c4]">
          <DiscordIcon /> {t.entrarDiscord}
        </button>
      </div>
    </Painel>
  );
}

function JogoEmDestaque({
  jogo,
  posicao,
  total,
  direcao,
  onIr,
  modo,
  estado,
  enviando,
  aceso,
  onEnviar,
  onErro,
}: {
  jogo: Partida;
  posicao: number;
  total: number;
  direcao: number;
  onIr: (d: number) => void;
  modo: Modo;
  estado: Estado;
  enviando: boolean;
  aceso: boolean;
  onEnviar: (e: Envio) => void;
  onErro: (m: string) => void;
}) {
  const t = useT();
  const { idioma } = useIdioma();
  const [m, setM] = useState<number | null>(jogo.palpite?.mandante ?? null);
  const [v, setV] = useState<number | null>(jogo.palpite?.visitante ?? null);
  const [valor, setValor] = useState('');
  const [agora, setAgora] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setAgora(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => setValor(''), [modo]);

  const mudarM = (x: number | null) => {
    setM(x);
    if (x !== null && v === null) setV(0);
  };
  const mudarV = (x: number | null) => {
    setV(x);
    if (x !== null && m === null) setM(0);
  };
  const bloqueio = bloqueioDoJogo(jogo, modo, estado, idioma);
  const falta = jogo.dataIso ? new Date(jogo.dataIso).getTime() - agora : 0;
  const cravar = () => {
    if (m === null || v === null) return onErro(t.preencheGols);
    if (modo !== 'gratis' && !valor.trim()) return onErro(modo === 'chz' ? t.dizChz : t.dizPimentinhas);
    onEnviar({ partida: jogo, mandante: m, visitante: v, valor: modo === 'gratis' ? undefined : valor.trim().replace(',', '.') });
  };

  return (
    <Painel aceso={aceso}>
      <div className="flex items-center gap-3 border-b border-linha px-2 py-2 sm:px-4">
        <div className="flex items-center">
          <Seta lado="esq" onClick={() => onIr(-1)} disabled={total < 2} rotulo={t.jogoAnterior} />
          <span className="min-w-[5.5rem] text-center text-sm text-giz-2 tabular" aria-live="polite">
            {t.jogoDe(posicao, total)}
          </span>
          <Seta lado="dir" onClick={() => onIr(1)} disabled={total < 2} rotulo={t.proximoJogo} />
        </div>
        <p className="hidden min-w-0 flex-1 truncate text-sm text-giz-3 sm:block">
          {diaLongo(jogo.dataIso, idioma)}, {hora(jogo.dataIso, idioma)}
          {jogo.estadio ? `, ${jogo.estadio}` : ''}
        </p>
        <div className="ml-auto pr-2 text-right">
          <p className="led text-xl leading-none font-black tabular sm:text-2xl">{contagem(falta, idioma)}</p>
          <p className="mt-0.5 text-[0.7rem] text-giz-3">{t.paraApito}</p>
        </div>
      </div>

      <motion.div
        initial={{ opacity: 0, x: direcao * 36 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ type: 'spring', stiffness: 420, damping: 38 }}
      >
        <p className="px-4 pt-3 text-center text-xs text-giz-3 sm:hidden">
          {diaLongo(jogo.dataIso, idioma)}, {hora(jogo.dataIso, idioma)}
        </p>
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-3 py-4 sm:gap-8 sm:px-8 sm:py-5">
          <Time nome={jogo.mandante} escudo={jogo.escudoMandante} lado="mandante" />
          <div className="flex items-center gap-1.5 sm:gap-4">
            <Gols grande valor={m} onChange={mudarM} disabled={Boolean(bloqueio)} time={jogo.mandante} aceso={aceso} />
            <span className="led pb-1 text-2xl font-black sm:text-3xl">x</span>
            <Gols grande valor={v} onChange={mudarV} disabled={Boolean(bloqueio)} time={jogo.visitante} aceso={aceso} />
          </div>
          <Time nome={jogo.visitante} escudo={jogo.escudoVisitante} lado="visitante" />
        </div>
      </motion.div>

      <div className="flex flex-col gap-3 border-t border-linha px-4 py-3 sm:flex-row sm:items-center sm:justify-end sm:px-6">
        <p className="text-sm text-giz-3 sm:mr-auto">
          {bloqueio ? (
            <span className="text-giz-2">{bloqueio}.</span>
          ) : (
            <>
              <span className="text-giz-2">{infoModo(modo, idioma).curto}:</span> {pagamento(modo, estado, t)}
            </>
          )}
        </p>
        <AnimatePresence initial={false}>
          {!bloqueio && modo !== 'gratis' && (
            <motion.label initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex items-center rounded-md bg-campo-900 ring-1 ring-linha focus-within:ring-placar/60">
              <span className="sr-only">{modo === 'chz' ? t.valorChz : t.pimentinhas}</span>
              <input
                inputMode="decimal"
                value={valor}
                onChange={(e) => setValor(e.target.value)}
                placeholder={modo === 'chz' ? t.deAte(estado.chz.min, estado.chz.max) : t.voceTem(estado.saldoPts)}
                className="w-full min-w-0 bg-transparent px-3 py-2.5 text-sm tabular outline-none placeholder:text-giz-3 sm:w-36"
              />
              <span className="pr-3 text-sm text-giz-3">{modo === 'chz' ? 'CHZ' : t.pts}</span>
            </motion.label>
          )}
        </AnimatePresence>
        <BotaoCravar modo={modo} disabled={Boolean(bloqueio)} enviando={enviando} feito={aceso} rotulo={t.acaoPalpite(ehAtualizacao(jogo, modo))} onClick={cravar} grande />
      </div>
    </Painel>
  );
}

/** Quanto o modo paga, em uma linha. */
export function pagamento(modo: Modo, estado: Estado, t: Textos) {
  if (modo === 'chz') return estado.chz.enabled ? t.pagaChz(estado.chz.multExato, estado.chz.multVencedor) : t.desativadoAgora;
  if (modo === 'pimentinhas') return t.pagaPimentinhas(estado.regras.multExato, estado.regras.multVencedor);
  return t.pagaGratis(estado.regras.pontosExato, estado.regras.pontosVencedor);
}

function Seta({ lado, onClick, disabled, rotulo }: { lado: 'esq' | 'dir'; onClick: () => void; disabled: boolean; rotulo: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={rotulo}
      className="grid h-9 w-9 place-items-center rounded-md text-giz-2 transition-colors hover:bg-white/5 hover:text-giz disabled:opacity-30"
    >
      {lado === 'esq' ? <ChevronLeft size={18} /> : <ChevronRight size={18} />}
    </button>
  );
}

function Time({ nome, escudo, lado }: { nome: string; escudo?: string | null; lado: 'mandante' | 'visitante' }) {
  return (
    <div className={cn('flex min-w-0 flex-col items-center gap-2 text-center sm:flex-row sm:gap-4', lado === 'mandante' ? 'sm:justify-end sm:text-right' : 'sm:justify-start sm:text-left')}>
      <span className={cn('min-w-0 max-w-full font-titulo text-[0.95rem] leading-none font-extrabold [overflow-wrap:anywhere] uppercase sm:text-[1.75rem] lg:text-[2.5rem]', lado === 'mandante' ? 'order-last sm:order-first' : 'order-last')}>{nome}</span>
      <Escudo nome={nome} url={escudo} tamanho="xl" />
    </div>
  );
}

export function BotaoCravar({
  modo,
  disabled,
  enviando,
  feito,
  rotulo,
  onClick,
  grande = false,
}: {
  modo: Modo;
  disabled: boolean;
  enviando: boolean;
  feito: boolean;
  rotulo: string;
  onClick: () => void;
  grande?: boolean;
}) {
  const { idioma } = useIdioma();
  const t = useT();
  const info = infoModo(modo, idioma);
  return (
    <motion.button
      whileTap={{ scale: 0.97 }}
      disabled={disabled || enviando}
      onClick={onClick}
      className={cn(
        'flex shrink-0 items-center justify-center gap-2 rounded-md font-semibold transition-opacity disabled:cursor-not-allowed disabled:opacity-35',
        grande ? 'px-6 py-3' : 'px-3.5 py-2 text-sm',
      )}
      style={{ background: disabled ? 'rgba(242,239,230,0.08)' : info.cor, color: disabled ? '#c0cac3' : info.tinta }}
    >
      {enviando ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" /> : feito ? t.cravadoBotao : rotulo}
    </motion.button>
  );
}

/** Números da pessoa nesta rodada, ao lado do título. */
function Resumo({ estado }: { estado: Estado }) {
  const t = useT();
  const abertos = estado.partidas.filter((p) => p.aberta).length;
  const feitos = estado.partidas.filter((p) => p.aberta && p.palpite).length;
  const itens: { rotulo: string; valor: string; cor: string }[] = [
    { rotulo: t.resumoPalpitados, valor: `${feitos}/${abertos}`, cor: 'text-placar' },
    { rotulo: t.resumoPimentinhas, valor: String(estado.saldoPts), cor: 'text-pimenta' },
  ];
  if (estado.chz.enabled) itens.push({ rotulo: 'CHZ', valor: estado.chz.saldo, cor: 'text-chz' });
  return (
    <dl className="flex gap-2 sm:gap-3">
      {itens.map((i) => (
        <div key={i.rotulo} className="flex min-w-[5.5rem] flex-col-reverse rounded-lg bg-black/35 px-3.5 py-2.5 ring-1 ring-linha">
          <dt className="mt-1 text-xs text-giz-3">{i.rotulo}</dt>
          <dd className={cn('font-titulo text-2xl leading-none font-black tabular', i.cor)}>{i.valor}</dd>
        </div>
      ))}
    </dl>
  );
}
