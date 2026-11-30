'use client';
import { AnimatePresence, motion } from 'motion/react';
import { Check, ChevronDown } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Carteira, Estado, LinhaRanking, Ranking } from '@/lib/types';
import { hora } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useIdioma, useT } from '@/lib/i18n';

function Titulo({ children, texto }: { children: React.ReactNode; texto?: React.ReactNode }) {
  return (
    <div className="mb-6 max-w-[62ch]">
      <h2 className="font-titulo text-[2.4rem] leading-none font-black sm:text-[2.9rem]">{children}</h2>
      {texto && <p className="mt-2.5 text-giz-2">{texto}</p>}
    </div>
  );
}

export function Vazio({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl px-6 py-10 text-center text-giz-2 ring-1 ring-linha ring-inset">{children}</p>;
}

/* ---------------------------------------------------------------- Meus palpites */
export function MeusPalpites({ estado }: { estado: Estado | null }) {
  const t = useT();
  const { idioma } = useIdioma();
  const feitos = estado?.partidas.filter((p) => p.palpite || p.chzBet) ?? [];
  return (
    <section id="meus" className="scroll-mt-20 py-16">
      <Titulo>{t.meusTitulo}</Titulo>
      {!estado ? (
        <Vazio>{t.meusSemLogin}</Vazio>
      ) : feitos.length === 0 ? (
        <Vazio>{t.meusVazio}</Vazio>
      ) : (
        <table className="w-full text-left">
          <caption className="sr-only">{t.meusCaption}</caption>
          <thead className="text-sm text-giz-3">
            <tr className="border-b border-linha">
              <th className="py-2.5 pr-4 font-normal">{t.colJogo}</th>
              <th className="py-2.5 pr-4 font-normal">{t.colPlacar}</th>
              <th className="hidden py-2.5 pr-4 font-normal sm:table-cell">{t.colEmJogo}</th>
              <th className="py-2.5 text-right font-normal">{t.colSituacao}</th>
            </tr>
          </thead>
          <tbody>
            {feitos.map((p) => (
              <tr key={p.partidaId} className="border-b border-linha">
                <td className="py-3 pr-4">
                  <span className="font-semibold">{p.mandante}</span> <span className="text-giz-3">x</span> <span className="font-semibold">{p.visitante}</span>
                  <span className="ml-2 text-sm text-giz-3 tabular">{hora(p.dataIso, idioma)}</span>
                </td>
                <td className="py-3 pr-4">
                  <span className="led text-xl font-black tabular">{p.palpite ? `${p.palpite.mandante}x${p.palpite.visitante}` : '–'}</span>
                </td>
                <td className="hidden py-3 pr-4 text-sm sm:table-cell">
                  {p.palpite && p.palpite.aposta > 0 && <span className="mr-3 text-pimenta tabular">{t.nPimentinhas(p.palpite.aposta)}</span>}
                  {p.chzBet && <span className="text-chz tabular">{p.chzBet.valor} CHZ</span>}
                  {!(p.palpite && p.palpite.aposta > 0) && !p.chzBet && <span className="text-giz-3">{t.soGratis}</span>}
                </td>
                <td className={cn('py-3 text-right text-sm', p.aberta ? 'text-giz-2' : 'text-giz-3')}>
                  {p.palpite?.pontos != null && !p.aberta ? <span className="text-placar tabular">+{p.palpite.pontos} pts</span> : p.aberta ? t.daPraMudar : t.encerrado}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

/* ---------------------------------------------------------------- Ranking */
export function SecaoRanking({ logado, carregar }: { logado: boolean; carregar: (t: 'rodada' | 'geral') => Promise<Ranking> }) {
  const t = useT();
  const [tipo, setTipo] = useState<'rodada' | 'geral'>('rodada');
  const [dados, setDados] = useState<Ranking | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (!logado) return;
    let vivo = true;
    setErro(null);
    carregar(tipo)
      .then((r) => vivo && setDados(r))
      .catch((e: Error) => vivo && setErro(e.message));
    return () => {
      vivo = false;
    };
  }, [logado, tipo, carregar]);

  const fora = dados?.voce && !dados.top.some((l) => l.voce) ? dados.voce : null;

  return (
    <section id="ranking" className="scroll-mt-20 border-t border-linha py-16">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <Titulo texto={tipo === 'rodada' ? t.rankingTextoRodada : t.rankingTextoGeral}>{t.rankingTitulo}</Titulo>
        <div role="tablist" aria-label={t.tipoRanking} className="mb-6 inline-flex self-start rounded-lg bg-campo-900 p-1 ring-1 ring-linha sm:self-auto">
          {(['rodada', 'geral'] as const).map((aba) => (
            <button
              key={aba}
              role="tab"
              aria-selected={tipo === aba}
              onClick={() => setTipo(aba)}
              className={cn('rounded-md px-4 py-1.5 text-sm font-semibold transition-colors', tipo === aba ? 'bg-giz text-campo-950' : 'text-giz-2 hover:text-giz')}
            >
              {aba === 'rodada' ? (dados?.rodada && tipo === 'rodada' ? t.abaRodadaN(dados.rodada.numero) : t.abaRodada) : t.abaGeral}
            </button>
          ))}
        </div>
      </div>

      {!logado ? (
        <Vazio>{t.rankingSemLogin}</Vazio>
      ) : erro ? (
        <Vazio>{erro}</Vazio>
      ) : !dados ? (
        <div className="h-64 animate-pulse rounded-xl bg-campo-900" />
      ) : dados.top.length === 0 ? (
        <Vazio>{t.rankingVazio}</Vazio>
      ) : (
        <ol className="overflow-hidden rounded-xl ring-1 ring-linha">
          <li className="grid grid-cols-[2.75rem_1fr_4.5rem_4rem] gap-2 bg-campo-900 px-4 py-2 text-xs text-giz-3 sm:grid-cols-[3rem_1fr_6rem_6rem_5rem]" aria-hidden="true">
            <span>#</span>
            <span>{t.colTorcedor}</span>
            <span className="text-right">{t.colExatos}</span>
            <span className="hidden text-right sm:block">{t.colVencedor}</span>
            <span className="text-right">{t.colPontos}</span>
          </li>
          {dados.top.map((l) => (
            <LinhaRank key={`${l.posicao}-${l.nome}`} l={l} />
          ))}
          {fora && (
            <>
              <li className="border-t border-dashed border-linha px-4 py-1 text-center text-xs text-giz-3" aria-hidden="true">
                …
              </li>
              <LinhaRank l={fora} />
            </>
          )}
        </ol>
      )}
      {dados && dados.total > dados.top.length && <p className="mt-3 text-sm text-giz-3">{t.rankingTotal(dados.total)}</p>}
    </section>
  );
}

function LinhaRank({ l }: { l: LinhaRanking }) {
  const t = useT();
  const podio = l.posicao <= 3;
  return (
    <li
      className={cn(
        'grid grid-cols-[2.75rem_1fr_4.5rem_4rem] items-center gap-2 border-t border-linha px-4 py-2.5 sm:grid-cols-[3rem_1fr_6rem_6rem_5rem]',
        l.voce && 'bg-placar-fraco',
      )}
    >
      <span className={cn('tabular', podio ? 'led text-xl font-black' : 'text-giz-3')}>{l.posicao}</span>
      <span className="truncate font-semibold">
        {l.nome}
        {l.voce && <span className="ml-2 text-xs font-normal text-placar">{t.voce}</span>}
      </span>
      <span className="text-right text-giz-2 tabular">{l.exatos}</span>
      <span className="hidden text-right text-giz-2 tabular sm:block">{l.vencedor}</span>
      <span className="text-right font-titulo text-xl font-black tabular">{l.pontos}</span>
    </li>
  );
}

/* ---------------------------------------------------------------- Carteira */
export function SecaoCarteira({
  logado,
  carteiras,
  etapa,
  temMetamask,
  onVerificar,
  onRemover,
}: {
  logado: boolean;
  carteiras: Carteira[];
  etapa: 0 | 1 | 2 | 3;
  temMetamask: boolean;
  onVerificar: () => void;
  onRemover: (a: string) => void;
}) {
  const t = useT();
  const [confirmar, setConfirmar] = useState<string | null>(null);
  const verificada = carteiras.some((c) => c.verifiedAt);
  const status =
    etapa === 1
      ? t.cartEtapa1
      : etapa === 2
        ? t.cartEtapa2
        : !logado
          ? t.cartSemLogin
          : verificada
            ? t.cartOk
            : !temMetamask
              ? t.cartSemMetamask
              : t.cartPronto;

  return (
    <section id="carteira" className="scroll-mt-20 border-t border-linha py-16">
      <Titulo texto={t.cartTexto}>{t.cartTitulo}</Titulo>

      <div className="grid gap-8 lg:grid-cols-[1fr_1fr]">
        <div className="rounded-xl bg-campo-900 p-5 ring-1 ring-linha">
          <p className={cn('flex items-start gap-2', verificada && etapa === 3 ? 'text-ok' : 'text-giz')}>
            {verificada && etapa === 3 && <Check size={18} strokeWidth={3} className="mt-0.5 shrink-0" />}
            <span aria-live="polite">{status}</span>
          </p>
          <button
            onClick={onVerificar}
            disabled={!logado || etapa === 1 || etapa === 2}
            className="mt-5 rounded-md bg-placar px-5 py-3 font-semibold text-campo-950 transition-opacity hover:opacity-90 disabled:opacity-40"
          >
            {etapa === 1 ? t.esperandoMetamask : etapa === 2 ? t.esperandoAssinatura : verificada ? t.verificarOutra : t.verificarCarteira}
          </button>
          <p className="mt-5 text-sm text-giz-3">
            {verificada && !temMetamask && logado ? t.cartOutraSemMetamask : ''}
            {t.cartCorretora}
          </p>
        </div>

        <div>
          <h3 className="text-sm text-giz-3">{t.cartNoPerfil}</h3>
          {carteiras.length === 0 ? (
            <p className="mt-3 text-giz-2">{logado ? t.nenhumaAinda : t.entraPraVer}</p>
          ) : (
            <ul className="mt-3 divide-y divide-linha border-y border-linha">
              <AnimatePresence initial={false}>
                {carteiras.map((c) => (
                  <motion.li key={c.address} layout exit={{ opacity: 0, height: 0 }} className="flex items-center gap-3 py-3">
                    <code className="min-w-0 flex-1 truncate text-sm tabular" title={c.address}>
                      {c.address.slice(0, 8)}…{c.address.slice(-6)}
                    </code>
                    <span className={cn('text-sm', c.verifiedAt ? 'text-ok' : 'text-giz-3')}>{c.verifiedAt ? t.verificada : t.naoVerificada}</span>
                    <button
                      onClick={() => (confirmar === c.address ? (onRemover(c.address), setConfirmar(null)) : setConfirmar(c.address))}
                      className={cn('rounded-md px-2 py-1 text-sm transition-colors', confirmar === c.address ? 'bg-chz/15 text-chz' : 'text-giz-3 hover:text-giz')}
                    >
                      {confirmar === c.address ? t.confirmarRemocao : t.remover}
                    </button>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------- Regras */
export function Regras({ estado }: { estado: Estado | null }) {
  const t = useT();
  const r = estado?.regras;
  const modos = [
    { nome: t.regrasGratis, cor: 'text-giz', exato: `${r?.pontosExato ?? 3} pts`, vencedor: `${r?.pontosVencedor ?? 1} pt`, erro: t.erroNada },
    { nome: t.regrasPimentinhas, cor: 'text-pimenta', exato: `${r?.multExato ?? 3}×`, vencedor: `${r?.multVencedor ?? 2}×`, erro: t.erroPerdePimentinhas },
    { nome: t.regrasChz, cor: 'text-chz', exato: `${estado?.chz.multExato ?? '–'}×`, vencedor: `${estado?.chz.multVencedor ?? '–'}×`, erro: t.erroPerdeChz },
  ];
  return (
    <section id="regras" className="scroll-mt-20 border-t border-linha py-16">
      <Titulo texto={t.regrasTexto}>{t.regrasTitulo}</Titulo>
      <div className="grid gap-3 sm:grid-cols-3">
        {modos.map((m) => (
          <div key={m.nome} className="rounded-xl bg-campo-900 p-5 ring-1 ring-linha">
            <h3 className={cn('font-semibold', m.cor)}>{m.nome}</h3>
            <dl className="mt-3 grid grid-cols-2 gap-3">
              <div className="flex flex-col-reverse">
                <dt className="text-xs text-giz-3">{t.placarExato}</dt>
                <dd className="led text-3xl font-black">{m.exato}</dd>
              </div>
              <div className="flex flex-col-reverse">
                <dt className="text-xs text-giz-3">{t.soVencedor}</dt>
                <dd className="led text-3xl font-black">{m.vencedor}</dd>
              </div>
            </dl>
            <p className="mt-3 text-sm text-giz-3">{t.errou(m.erro)}</p>
          </div>
        ))}
      </div>

      <div className="mt-12 max-w-[70ch]">
        <h3 className="font-titulo text-3xl font-black">{t.duvida}</h3>
        <div className="mt-3 divide-y divide-linha border-y border-linha">
          {t.perguntas.map(([q, a]) => (
            <Pergunta key={q} q={q} a={a} />
          ))}
        </div>
        <p className="mt-4 text-sm text-giz-3">{t.ajuda}</p>
      </div>
    </section>
  );
}

function Pergunta({ q, a }: { q: string; a: string }) {
  const [aberta, setAberta] = useState(false);
  return (
    <div>
      <button onClick={() => setAberta((x) => !x)} aria-expanded={aberta} className="flex w-full items-center justify-between gap-4 py-4 text-left font-semibold">
        {q}
        <motion.span animate={{ rotate: aberta ? 180 : 0 }} className="text-giz-3">
          <ChevronDown size={18} />
        </motion.span>
      </button>
      <AnimatePresence initial={false}>
        {aberta && (
          <motion.p initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden pb-4 text-giz-2">
            {a}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}
