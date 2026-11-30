'use client';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Lock } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Gols } from '@/components/Gols';
import { Escudo } from '@/components/Escudo';
import { BotaoCravar, type Envio } from '@/components/Placar';
import { infoModo } from '@/lib/modos';
import { useIdioma, useT } from '@/lib/i18n';
import { bloqueioDoJogo, rotuloAcao } from '@/lib/regras';
import { chaveDia, diaCurto, hora } from '@/lib/format';
import type { Estado, Modo, Partida } from '@/lib/types';
import { cn } from '@/lib/utils';

type Rascunho = { m: number | null; v: number | null; valor: string };

/** Pronto para cravar: placar completo, diferente do salvo (no Grátis) e com valor (nos modos pagos). */
function prontoParaEnviar(p: Partida, r: Rascunho | undefined, modo: Modo, estado: Estado): Envio | null {
  if (!r || r.m === null || r.v === null || bloqueioDoJogo(p, modo, estado)) return null;
  if (modo === 'gratis') {
    if (p.palpite && p.palpite.mandante === r.m && p.palpite.visitante === r.v) return null;
    return { partida: p, mandante: r.m, visitante: r.v };
  }
  if (!r.valor.trim()) return null;
  return { partida: p, mandante: r.m, visitante: r.v, valor: r.valor.trim().replace(',', '.') };
}

/** Todos os jogos da rodada em cartões, com filtro por dia e envio de vários de uma vez. */
export function Volante({
  estado,
  modo,
  enviando,
  aceso,
  onEnviar,
  onEnviarVarios,
  onErro,
}: {
  estado: Estado;
  modo: Modo;
  enviando: number | null;
  aceso: number[];
  onEnviar: (e: Envio) => Promise<boolean>;
  onEnviarVarios: (l: Envio[]) => Promise<number[]>;
  onErro: (m: string) => void;
}) {
  const t = useT();
  const { idioma } = useIdioma();
  const [dia, setDia] = useState<string>('todos');
  const [soSemPalpite, setSoSemPalpite] = useState(false);
  const [rascunhos, setRascunhos] = useState<Record<number, Rascunho>>({});
  const [enviandoVarios, setEnviandoVarios] = useState(false);

  // Trocar de modo zera os valores digitados (CHZ e pimentinhas não se misturam).
  useEffect(() => {
    setRascunhos((rs) => Object.fromEntries(Object.entries(rs).map(([k, r]) => [k, { ...r, valor: '' }])));
  }, [modo]);

  const ordenados = useMemo(() => [...estado.partidas].sort((a, b) => (a.dataIso ?? '').localeCompare(b.dataIso ?? '')), [estado]);
  const dias = useMemo(() => {
    const vistos = new Map<string, string>();
    for (const p of ordenados) if (!vistos.has(chaveDia(p.dataIso))) vistos.set(chaveDia(p.dataIso), diaCurto(p.dataIso, idioma));
    return [...vistos];
  }, [ordenados, idioma]);
  const visiveis = ordenados.filter((p) => (dia === 'todos' || chaveDia(p.dataIso) === dia) && (!soSemPalpite || (p.aberta && !p.palpite)));
  const prontos = ordenados.map((p) => prontoParaEnviar(p, rascunhos[p.partidaId], modo, estado)).filter((x): x is Envio => x !== null);

  const mudar = (p: Partida, parcial: Partial<Rascunho>) =>
    setRascunhos((rs) => {
      const r = { ...(rs[p.partidaId] ?? { m: p.palpite?.mandante ?? null, v: p.palpite?.visitante ?? null, valor: '' }), ...parcial };
      // Mexeu num lado: o outro, se vazio, vira 0 (é o que o placar já mostra apagado).
      if ('m' in parcial && r.m !== null && r.v === null) r.v = 0;
      if ('v' in parcial && r.v !== null && r.m === null) r.m = 0;
      return { ...rs, [p.partidaId]: r };
    });
  const limpar = (ids: number[]) =>
    setRascunhos((rs) => {
      const n = { ...rs };
      for (const id of ids) delete n[id];
      return n;
    });

  const cravarUm = async (p: Partida) => {
    const r = rascunhos[p.partidaId] ?? { m: p.palpite?.mandante ?? null, v: p.palpite?.visitante ?? null, valor: '' };
    if (r.m === null || r.v === null) return onErro(t.preencheGols);
    if (modo !== 'gratis' && !r.valor.trim()) return onErro(modo === 'chz' ? t.dizChz : t.dizPimentinhas);
    const ok = await onEnviar({ partida: p, mandante: r.m, visitante: r.v, valor: modo === 'gratis' ? undefined : r.valor.trim().replace(',', '.') });
    if (ok) limpar([p.partidaId]);
  };
  const cravarTodos = async () => {
    setEnviandoVarios(true);
    const ok = await onEnviarVarios(prontos);
    limpar(ok);
    setEnviandoVarios(false);
  };

  const semPalpite = ordenados.filter((p) => p.aberta && !p.palpite).length;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2" role="group" aria-label={t.filtrarJogos}>
        <Filtro ativo={dia === 'todos'} onClick={() => setDia('todos')}>
          {t.todos}
        </Filtro>
        {dias.map(([k, rotulo]) => (
          <Filtro key={k} ativo={dia === k} onClick={() => setDia(k)}>
            {rotulo}
          </Filtro>
        ))}
        <span className="mx-1 hidden h-5 w-px bg-linha sm:block" />
        <Filtro ativo={soSemPalpite} onClick={() => setSoSemPalpite((x) => !x)} marcar>
          {t.semPalpite} <span className="text-giz-3 tabular">{semPalpite}</span>
        </Filtro>
      </div>

      {visiveis.length === 0 ? (
        <p className="rounded-xl px-6 py-10 text-center text-giz-2 ring-1 ring-linha ring-inset">
          {soSemPalpite ? t.todosCravados : t.nenhumJogoDia}
        </p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {visiveis.map((p) => (
            <Cartao
              key={p.partidaId}
              partida={p}
              modo={modo}
              estado={estado}
              rascunho={rascunhos[p.partidaId]}
              pronto={prontos.some((x) => x.partida.partidaId === p.partidaId)}
              enviando={enviando === p.partidaId}
              aceso={aceso.includes(p.partidaId)}
              onMudar={(r) => mudar(p, r)}
              onCravar={() => cravarUm(p)}
            />
          ))}
        </ul>
      )}

      <AnimatePresence>
        {prontos.length >= 2 && (
          <motion.div
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 420, damping: 36 }}
            className="fixed inset-x-0 z-40 flex justify-center px-4"
            style={{ bottom: 'calc(16px + env(safe-area-inset-bottom, 0px))' }}
          >
            <div className="flex w-full max-w-md items-center gap-3 rounded-xl bg-campo-800/95 p-2 pl-4 shadow-[0_20px_50px_-10px_rgba(0,0,0,0.8)] ring-1 ring-white/15 backdrop-blur-md">
              <p className="min-w-0 flex-1 text-sm">
                <span className="font-semibold tabular">{t.nPalpites(prontos.length)}</span> <span className="text-giz-2">{t.prontosNo(infoModo(modo, idioma).curto)}</span>
              </p>
              <button
                onClick={() => limpar(prontos.map((x) => x.partida.partidaId))}
                disabled={enviandoVarios}
                className="rounded-md px-3 py-2 text-sm text-giz-2 transition-colors hover:text-giz disabled:opacity-40"
              >
                {t.descartar}
              </button>
              <BotaoCravar modo={modo} disabled={false} enviando={enviandoVarios} feito={false} rotulo={t.cravarOs(prontos.length)} onClick={cravarTodos} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Filtro({ ativo, onClick, children, marcar = false }: { ativo: boolean; onClick: () => void; children: React.ReactNode; marcar?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={ativo}
      className={cn(
        'flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm transition-colors',
        ativo ? 'bg-giz font-semibold text-campo-950' : 'text-giz-2 ring-1 ring-linha hover:text-giz hover:ring-white/25',
      )}
    >
      {marcar && ativo && <Check size={14} strokeWidth={3} />}
      {children}
    </button>
  );
}

function Cartao({
  partida,
  modo,
  estado,
  rascunho,
  pronto,
  enviando,
  aceso,
  onMudar,
  onCravar,
}: {
  partida: Partida;
  modo: Modo;
  estado: Estado;
  rascunho?: Rascunho;
  pronto: boolean;
  enviando: boolean;
  aceso: boolean;
  onMudar: (r: Partial<Rascunho>) => void;
  onCravar: () => void;
}) {
  const t = useT();
  const { idioma } = useIdioma();
  const pal = partida.palpite;
  const m = rascunho?.m ?? pal?.mandante ?? null;
  const v = rascunho?.v ?? pal?.visitante ?? null;
  const valor = rascunho?.valor ?? '';
  const bloqueio = bloqueioDoJogo(partida, modo, estado, idioma);

  return (
    <motion.li
      animate={{ backgroundColor: aceso ? 'rgba(247,183,49,0.12)' : 'rgba(10,28,21,1)' }}
      transition={{ duration: aceso ? 0.15 : 0.9 }}
      className={cn(
        'flex flex-col rounded-lg ring-1 transition-shadow',
        pronto ? 'ring-placar/50' : 'ring-linha',
        !partida.aberta && 'opacity-55',
      )}
    >
      <div className="flex items-center justify-between gap-2 px-3.5 pt-3 text-xs">
        <span className="text-giz-3 tabular">
          {diaCurto(partida.dataIso, idioma)}, {hora(partida.dataIso, idioma)}
        </span>
        <Situacao partida={partida} pronto={pronto} />
      </div>

      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-1.5 px-2 py-2.5">
        <Lado nome={partida.mandante} escudo={partida.escudoMandante} />
        <div className="flex items-center gap-1">
          <Gols valor={m} onChange={(x) => onMudar({ m: x })} disabled={Boolean(bloqueio)} time={partida.mandante} aceso={aceso} />
          <span className="text-sm text-giz-3">x</span>
          <Gols valor={v} onChange={(x) => onMudar({ v: x })} disabled={Boolean(bloqueio)} time={partida.visitante} aceso={aceso} />
        </div>
        <Lado nome={partida.visitante} escudo={partida.escudoVisitante} />
      </div>

      <div className="mt-auto flex min-h-[3.25rem] items-center gap-2 border-t border-linha px-3 py-2">
        {bloqueio ? (
          <span className="flex items-center gap-1.5 text-xs text-giz-3">
            <Lock size={12} /> {bloqueio}
          </span>
        ) : (
          <>
            {modo !== 'gratis' ? (
              <label className="flex min-w-0 flex-1 items-center rounded-md bg-campo-950 ring-1 ring-linha focus-within:ring-placar/60">
                <span className="sr-only">{modo === 'chz' ? t.valorChz : t.pimentinhas}</span>
                <input
                  inputMode="decimal"
                  value={valor}
                  onChange={(e) => onMudar({ valor: e.target.value })}
                  placeholder={modo === 'chz' ? t.minimo(estado.chz.min) : t.quantas}
                  className="w-full min-w-0 bg-transparent px-2.5 py-1.5 text-sm tabular outline-none placeholder:text-giz-3"
                />
                <span className="pr-2 text-xs text-giz-3">{modo === 'chz' ? 'CHZ' : t.pts}</span>
              </label>
            ) : (
              <span className="flex-1 truncate text-xs text-giz-3">
                {pal && partida.chzBet ? t.chzApostados(partida.chzBet.valor) : pal && pal.aposta > 0 ? t.pimentinhasNoJogo(pal.aposta) : ''}
              </span>
            )}
            <BotaoCravar modo={modo} disabled={false} enviando={enviando} feito={aceso} rotulo={rotuloAcao(partida, modo, idioma)} onClick={onCravar} />
          </>
        )}
      </div>
    </motion.li>
  );
}

function Situacao({ partida, pronto }: { partida: Partida; pronto: boolean }) {
  const t = useT();
  const pal = partida.palpite;
  if (!partida.aberta) return <span className="text-giz-3">{t.encerrado}</span>;
  if (pronto) return <span className="font-semibold text-placar">{t.prontoPraCravar}</span>;
  if (pal)
    return (
      <span className="flex items-center gap-1 text-ok">
        <Check size={12} strokeWidth={3} /> {pal.mandante} x {pal.visitante}
      </span>
    );
  return <span className="text-giz-2">{t.semPalpite}</span>;
}

function Lado({ nome, escudo }: { nome: string; escudo?: string | null }) {
  return (
    <div className="flex min-w-0 flex-col items-center gap-1.5 text-center">
      <Escudo nome={nome} url={escudo} />
      <span className="w-full text-[0.8rem] leading-tight font-semibold break-words">{nome}</span>
    </div>
  );
}
