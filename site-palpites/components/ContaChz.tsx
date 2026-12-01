'use client';
import { Copy, Check } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import * as api from '@/lib/api';
import type { ContaChz as Conta } from '@/lib/types';
import { contaChzDemo } from '@/lib/demo';
import { cn } from '@/lib/utils';
import { useT } from '@/lib/i18n';

/**
 * Conta CHZ: tudo do Palpito CHZ/Fan Token fica no site (o Discord não tem mais CHZ para os membros).
 * Saldo, endereço de depósito, confirmar depósito pelo hash, pedir saque e histórico.
 */
export function ContaChz({
  logado,
  demo,
  versao,
  avisar,
  onSaldo,
}: {
  logado: boolean;
  demo: boolean;
  versao: number;
  avisar: (texto: string, erro?: boolean) => void;
  onSaldo: () => void;
}) {
  const t = useT().chz;
  const [conta, setConta] = useState<Conta | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [hash, setHash] = useState('');
  const [valor, setValor] = useState('');
  const [destino, setDestino] = useState('');
  const [ocupado, setOcupado] = useState<'confirmar' | 'sacar' | null>(null);
  const [copiado, setCopiado] = useState(false);

  const carregar = useCallback(async () => {
    if (demo) {
      setConta(contaChzDemo());
      setDestino((d) => d || contaChzDemo().carteiras[0]);
      return;
    }
    if (!logado) return;
    try {
      const c = await api.carregarContaChz();
      setConta(c);
      setErro(null);
      setDestino((d) => d || c.carteiras[0] || '');
    } catch (e) {
      setErro((e as Error).message);
    }
  }, [logado, demo]);

  useEffect(() => {
    void carregar();
  }, [carregar, versao]);

  const copiar = async () => {
    if (!conta?.enderecoDeposito) return;
    try {
      await navigator.clipboard.writeText(conta.enderecoDeposito);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 1800);
    } catch {
      avisar(t.copiarFalhou, true);
    }
  };

  const confirmar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hash.trim()) return;
    if (demo) return avisar(t.previa, true);
    setOcupado('confirmar');
    try {
      const r = await api.confirmarDepositoChz(hash.trim());
      setConta(r);
      setHash('');
      avisar(t.depositoCreditado(r.creditado));
      onSaldo();
    } catch (er) {
      avisar((er as Error).message, true);
    } finally {
      setOcupado(null);
    }
  };

  const sacar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valor.trim()) return;
    if (demo) return avisar(t.previa, true);
    setOcupado('sacar');
    try {
      const r = await api.sacarChz(valor.trim(), destino || undefined);
      setConta(r);
      setValor('');
      avisar(t.saquePedido(r.saque));
      onSaldo();
    } catch (er) {
      avisar((er as Error).message, true);
    } finally {
      setOcupado(null);
    }
  };

  return (
    <section id="conta-chz" className="scroll-mt-20 border-t border-linha py-16">
      <div className="mb-6 max-w-[62ch]">
        <h2 className="font-titulo text-[2.4rem] leading-none font-black sm:text-[2.9rem]">{t.titulo}</h2>
        <p className="mt-2.5 text-giz-2">{t.texto}</p>
      </div>

      {!logado && !demo ? (
        <Aviso>{t.semLogin}</Aviso>
      ) : erro ? (
        <Aviso>{erro}</Aviso>
      ) : !conta ? (
        <Aviso>{t.carregando}</Aviso>
      ) : (
        <>
          {!conta.ativo && <p className="mb-6 rounded-md bg-placar-fraco px-4 py-3 text-sm text-placar">{t.desligado}</p>}
          <div className="grid gap-6 lg:grid-cols-3">
            {/* Saldo */}
            <div className="min-w-0 rounded-xl bg-campo-900 p-5 ring-1 ring-linha">
              <h3 className="text-sm text-giz-3">{t.saldo}</h3>
              <p className="mt-2 font-titulo text-4xl font-black text-chz tabular">{conta.saldoLabel}</p>
              <p className="mt-2 text-sm text-giz-3">{t.rede(conta.rede)}</p>
              <p className="mt-4 text-sm text-giz-2">{t.regras(conta.multExato, conta.multVencedor, conta.apostaMin, conta.apostaMax)}</p>
            </div>

            {/* Depositar */}
            <div className="min-w-0 rounded-xl bg-campo-900 p-5 ring-1 ring-linha">
              <h3 className="text-sm text-giz-3">{t.depositar}</h3>
              {conta.enderecoDeposito ? (
                <>
                  <div className="mt-2 flex items-center gap-2">
                    <code className="min-w-0 flex-1 truncate rounded-md bg-campo-950 px-3 py-2 text-sm tabular ring-1 ring-linha" title={conta.enderecoDeposito}>
                      {conta.enderecoDeposito}
                    </code>
                    <button onClick={copiar} aria-label={t.copiar} className="rounded-md p-2 text-giz-2 ring-1 ring-linha transition-colors hover:text-giz">
                      {copiado ? <Check size={16} className="text-ok" /> : <Copy size={16} />}
                    </button>
                  </div>
                  <p className="mt-2 text-sm text-giz-3">{t.depositoComo(conta.depositoMin)}</p>
                  {conta.carteiras.length === 0 && <p className="mt-2 text-sm text-placar">{t.semCarteira}</p>}
                </>
              ) : (
                <p className="mt-2 text-giz-2">{t.semEndereco}</p>
              )}
              <form onSubmit={confirmar} className="mt-4">
                <label htmlFor="hash-chz" className="text-sm text-giz-2">{t.confirmarRotulo}</label>
                <div className="mt-1.5 flex gap-2">
                  <input
                    id="hash-chz"
                    value={hash}
                    onChange={(e) => setHash(e.target.value)}
                    placeholder="0x…"
                    spellCheck={false}
                    className="min-w-0 flex-1 rounded-md bg-campo-950 px-3 py-2 text-sm ring-1 ring-linha outline-none focus:ring-placar"
                  />
                  <button disabled={ocupado !== null || !hash.trim()} className="rounded-md bg-placar px-4 py-2 text-sm font-semibold text-campo-950 transition-opacity hover:opacity-90 disabled:opacity-40">
                    {ocupado === 'confirmar' ? t.confirmando : t.confirmar}
                  </button>
                </div>
              </form>
            </div>

            {/* Sacar */}
            <div className="min-w-0 rounded-xl bg-campo-900 p-5 ring-1 ring-linha">
              <h3 className="text-sm text-giz-3">{t.sacar}</h3>
              {conta.carteiras.length === 0 ? (
                <p className="mt-2 text-giz-2">{t.semCarteira}</p>
              ) : conta.saquePendente ? (
                <p className="mt-2 text-giz-2">{t.saqueNaFila}</p>
              ) : (
                <form onSubmit={sacar} className="mt-2 space-y-3">
                  <div>
                    <label htmlFor="valor-saque" className="text-sm text-giz-2">{t.valor}</label>
                    <input
                      id="valor-saque"
                      value={valor}
                      onChange={(e) => setValor(e.target.value)}
                      inputMode="decimal"
                      placeholder={t.minimo(conta.saqueMin)}
                      className="mt-1.5 w-full rounded-md bg-campo-950 px-3 py-2 text-sm ring-1 ring-linha outline-none focus:ring-placar"
                    />
                  </div>
                  {conta.carteiras.length > 1 && (
                    <div>
                      <label htmlFor="destino-saque" className="text-sm text-giz-2">{t.destino}</label>
                      <select
                        id="destino-saque"
                        value={destino}
                        onChange={(e) => setDestino(e.target.value)}
                        className="mt-1.5 w-full rounded-md bg-campo-950 px-3 py-2 text-sm ring-1 ring-linha outline-none focus:ring-placar"
                      >
                        {conta.carteiras.map((c) => (
                          <option key={c} value={c}>{c.slice(0, 8)}…{c.slice(-6)}</option>
                        ))}
                      </select>
                    </div>
                  )}
                  <button disabled={ocupado !== null || !valor.trim()} className="w-full rounded-md bg-chz px-4 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-40">
                    {ocupado === 'sacar' ? t.pedindo : t.pedirSaque}
                  </button>
                  <p className="text-sm text-giz-3">{t.saqueComo}</p>
                </form>
              )}
            </div>
          </div>

          {/* Histórico */}
          <div className="mt-10 grid gap-8 lg:grid-cols-3">
            <Lista titulo={t.apostas} vazio={t.nenhuma}>
              {conta.apostas.map((a) => (
                <Linha key={a.id} esquerda={a.jogo} direita={a.valor} status={`${t.statusAposta[a.status] ?? a.status}${a.status === 'won' && a.premio ? ` ${a.premio}` : ''}`} tom={a.status === 'won' ? 'ok' : a.status === 'lost' ? 'ruim' : 'neutro'} />
              ))}
            </Lista>
            <Lista titulo={t.depositos} vazio={t.nenhum}>
              {conta.depositos.map((d) => (
                <Linha key={d.id} esquerda={`${d.hash.slice(0, 10)}…`} direita={d.valor} status={t.statusDeposito[d.status] ?? d.status} tom={d.status === 'credited' ? 'ok' : d.status === 'pending' ? 'neutro' : 'ruim'} />
              ))}
            </Lista>
            <Lista titulo={t.saques} vazio={t.nenhum}>
              {conta.saques.map((s) => (
                <Linha key={s.id} esquerda={`#${s.id} · ${s.destino.slice(0, 8)}…`} direita={s.valor} status={t.statusSaque[s.status] ?? s.status} tom={s.status === 'paid' ? 'ok' : s.status === 'pending' ? 'neutro' : 'ruim'} extra={s.status === 'rejected' && s.nota ? s.nota : null} />
              ))}
            </Lista>
          </div>
        </>
      )}
    </section>
  );
}

function Aviso({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl px-6 py-10 text-center text-giz-2 ring-1 ring-linha ring-inset">{children}</p>;
}

function Lista({ titulo, vazio, children }: { titulo: string; vazio: string; children: React.ReactNode[] }) {
  return (
    <div>
      <h3 className="text-sm text-giz-3">{titulo}</h3>
      {children.length === 0 ? (
        <p className="mt-3 text-sm text-giz-2">{vazio}</p>
      ) : (
        <ul className="mt-3 divide-y divide-linha border-y border-linha">{children}</ul>
      )}
    </div>
  );
}

function Linha({ esquerda, direita, status, tom, extra }: { esquerda: string; direita: string; status: string; tom: 'ok' | 'ruim' | 'neutro'; extra?: string | null }) {
  return (
    <li className="py-2.5 text-sm">
      <div className="flex items-baseline gap-3">
        <span className="min-w-0 flex-1 truncate text-giz" title={esquerda}>{esquerda}</span>
        <span className="tabular text-giz-2">{direita}</span>
      </div>
      <p className={cn('mt-0.5 text-[13px]', tom === 'ok' ? 'text-ok' : tom === 'ruim' ? 'text-chz' : 'text-giz-3')}>
        {status}
        {extra ? ` · ${extra}` : ''}
      </p>
    </li>
  );
}
