'use client';
import { MotionConfig } from 'motion/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Topo } from '@/components/Topo';
import { Placar, type Envio } from '@/components/Placar';
import { BarraModo } from '@/components/BarraModo';
import { Volante } from '@/components/Volante';
import { MeusPalpites, Regras, SecaoCarteira, SecaoRanking, Vazio } from '@/components/Secoes';
import { Toasts, type ToastMsg } from '@/components/Toast';
import * as api from '@/lib/api';
import { carteirasDemo, estadoDemo, rankingDemo } from '@/lib/demo';
import type { Carteira, Estado, Modo } from '@/lib/types';

type EthProvider = { request: (a: { method: string; params?: unknown[] }) => Promise<unknown> };
declare global {
  interface Window {
    ethereum?: EthProvider;
  }
}

function hexUtf8(s: string) {
  return '0x' + Array.from(new TextEncoder().encode(s), (b) => b.toString(16).padStart(2, '0')).join('');
}

export default function Pagina() {
  const [carregando, setCarregando] = useState(true);
  const [demo, setDemo] = useState(false);
  const [clientId, setClientId] = useState<string | null>(null);
  const [estado, setEstado] = useState<Estado | null>(null);
  const [modo, setModo] = useState<Modo>('gratis');
  const [enviando, setEnviando] = useState<number | null>(null);
  const [aceso, setAceso] = useState<number[]>([]);
  const [carteiras, setCarteiras] = useState<Carteira[]>([]);
  const [etapa, setEtapa] = useState<0 | 1 | 2 | 3>(0);
  const [toasts, setToasts] = useState<ToastMsg[]>([]);
  const [temMetamask, setTemMetamask] = useState(false);
  const idToast = useRef(0);

  const avisar = useCallback((texto: string, erro = false) => {
    const id = ++idToast.current;
    setToasts((t) => [...t.slice(-2), { id, texto, erro }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200);
  }, []);

  const acender = (ids: number[]) => {
    setAceso((a) => [...a, ...ids]);
    setTimeout(() => setAceso((a) => a.filter((x) => !ids.includes(x))), 1400);
  };
  const carregarRanking = useCallback((t: 'rodada' | 'geral') => (demo ? Promise.resolve(rankingDemo(t)) : api.carregarRanking(t)), [demo]);

  const carregarCarteiras = useCallback(async () => {
    try {
      const r = await api.listarCarteiras();
      setCarteiras(r.carteiras);
      if (r.carteiras.some((c) => c.verifiedAt)) setEtapa(3);
    } catch {
      /* sem carteiras */
    }
  }, []);

  useEffect(() => {
    setTemMetamask(Boolean(window.ethereum));
    const salvo = api.lembrarModo();
    if (salvo) setModo(salvo);
    const erroLogin = api.lerTokenDoHash();
    if (erroLogin) avisar(erroLogin, true);
    (async () => {
      const cfg = await api.carregarConfig();
      if (!cfg && api.API_EXTERNA) {
        // Site no Vercel e o bot não respondeu: avisa em vez de cair na prévia.
        avisar('Não deu pra falar com o bot agora. Tente de novo em instantes.', true);
        setCarregando(false);
        return;
      }
      if (!cfg) {
        setDemo(true);
        setEstado(estadoDemo());
        setCarteiras(carteirasDemo());
        setEtapa(3);
        setCarregando(false);
        return;
      }
      setClientId(cfg.clientId);
      if (api.getToken()) {
        try {
          setEstado(await api.carregarEstado());
          await carregarCarteiras();
          const aba = api.abaPendente();
          if (aba) setTimeout(() => document.getElementById(aba)?.scrollIntoView({ behavior: 'smooth' }), 400);
        } catch (e) {
          avisar((e as Error).message, true);
        }
      }
      setCarregando(false);
    })();
  }, [avisar, carregarCarteiras]);

  const trocarModo = (m: Modo) => {
    setModo(m);
    api.lembrarModo(m);
  };

  const entrar = () => {
    if (demo) return avisar('Esta é uma prévia. O login funciona no site do bot.', true);
    if (!clientId) return avisar('O login não carregou. Recarregue a página.', true);
    api.entrarComDiscord(clientId);
  };
  const sair = () => {
    api.sair();
    setEstado(null);
    setCarteiras([]);
    setEtapa(0);
  };

  /** Crava um palpite. Retorna true se deu certo; com silencioso, não mostra aviso nem acende. */
  const cravar = async ({ partida, mandante, visitante, valor }: Envio, silencioso = false): Promise<boolean> => {
    if (!estado?.rodada) return false;
    const placar = `${partida.mandante} ${mandante} x ${visitante} ${partida.visitante}`;
    if (demo) {
      setEstado((e) => {
        if (!e) return e;
        const partidas = e.partidas.map((p) => {
          if (p.partidaId !== partida.partidaId) return p;
          if (modo === 'chz') return { ...p, chzBet: { valor: valor ?? '0' }, palpite: p.palpite ?? { mandante, visitante, aposta: 0, apostaStatus: null } };
          if (modo === 'pimentinhas') return { ...p, palpite: { mandante, visitante, aposta: parseInt(valor ?? '0', 10) || 0, apostaStatus: 'pending' } };
          return { ...p, palpite: { ...(p.palpite ?? { aposta: 0, apostaStatus: null }), mandante, visitante } };
        });
        const gasto = modo === 'pimentinhas' ? parseInt(valor ?? '0', 10) || 0 : 0;
        return { ...e, partidas, saldoPts: Math.max(0, e.saldoPts - gasto) };
      });
      if (!silencioso) {
        acender([partida.partidaId]);
        avisar(`Cravado na prévia: ${placar}`);
      }
      return true;
    }
    setEnviando(partida.partidaId);
    try {
      const novo = await api.enviarPalpite({ modo, rodadaId: estado.rodada.id, partidaId: partida.partidaId, mandante, visitante, valor });
      setEstado(novo);
      if (!silencioso) {
        acender([partida.partidaId]);
        avisar(`Cravado: ${placar}`);
      }
      return true;
    } catch (e) {
      avisar(silencioso ? `${partida.mandante} x ${partida.visitante}: ${(e as Error).message}` : (e as Error).message, true);
      return false;
    } finally {
      setEnviando(null);
    }
  };

  /** Crava vários de uma vez, um depois do outro. Retorna os jogos que entraram. */
  const cravarVarios = async (lista: Envio[]) => {
    const ok: number[] = [];
    for (const e of lista) if (await cravar(e, true)) ok.push(e.partida.partidaId);
    if (ok.length) {
      acender(ok);
      avisar(ok.length === lista.length ? `${ok.length} palpites cravados.` : `${ok.length} de ${lista.length} palpites cravados.`);
    }
    return ok;
  };

  const verificar = async () => {
    if (demo) return avisar('Esta é uma prévia. A verificação funciona no site do bot.', true);
    const eth = window.ethereum;
    if (!eth) return avisar('Nenhuma carteira encontrada. Instale a MetaMask ou abra o site pelo app MetaMask.', true);
    try {
      setEtapa(1);
      const contas = (await eth.request({ method: 'eth_requestAccounts' })) as string[];
      const conta = String(contas?.[0] ?? '').toLowerCase();
      if (!conta) throw new Error('Nenhuma conta foi escolhida na carteira.');
      const { message } = await api.pedirDesafio(conta);
      setEtapa(2);
      const assinatura = (await eth.request({ method: 'personal_sign', params: [hexUtf8(message), conta] })) as string;
      const r = await api.verificarCarteira(conta, assinatura);
      setCarteiras(r.carteiras);
      setEtapa(3);
      avisar('Carteira verificada. Depósitos dela agora caem no seu saldo.');
    } catch (e) {
      const err = e as { code?: number; message?: string };
      setEtapa(carteiras.some((c) => c.verifiedAt) ? 3 : 0);
      avisar(err.code === 4001 ? 'Você cancelou na carteira. Nada mudou.' : err.message || 'Não deu para verificar. Tente de novo.', true);
    }
  };

  const remover = async (address: string) => {
    if (demo) return;
    try {
      const r = await api.removerCarteira(address);
      setCarteiras(r.carteiras);
      avisar('Carteira removida do seu perfil.');
    } catch (e) {
      avisar((e as Error).message, true);
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <Topo user={estado?.user ?? null} demo={demo} onEntrar={entrar} onSair={sair} avisar={avisar} />
      <main>
        <Placar estado={estado} modo={modo} carregando={carregando} enviando={enviando} aceso={aceso} onEnviar={(e) => cravar(e)} onErro={(m) => avisar(m, true)} onEntrar={entrar} />

        <div className="gutter mx-auto max-w-6xl">
          {demo && (
            <p className="mt-8 rounded-md bg-placar-fraco px-4 py-3 text-sm text-placar">
              Prévia com jogos de exemplo. No site do bot você entra com o Discord e o palpite vale de verdade.
            </p>
          )}

          <section id="jogos" className="scroll-mt-20 pt-14">
            <div className="mb-5 max-w-[62ch]">
              <h2 className="font-titulo text-[2.4rem] leading-none font-black sm:text-[2.9rem]">Os jogos da rodada</h2>
              <p className="mt-2.5 text-giz-2">Preenche quantos quiser e crava tudo de uma vez.</p>
            </div>
            <div className="sticky z-30 -mx-5 mb-5 border-y border-linha bg-campo-950/90 px-5 py-3 backdrop-blur-md sm:mx-0 sm:rounded-lg sm:border sm:px-4" style={{ top: 'calc(env(safe-area-inset-top, 0px) + 3.5rem)' }}>
              <BarraModo modo={modo} onModo={trocarModo} estado={estado} />
            </div>
            {!estado ? (
              <Vazio>Entra com o Discord pra ver os jogos e palpitar.</Vazio>
            ) : !estado.rodada || estado.partidas.length === 0 ? (
              <Vazio>Nenhuma rodada aberta agora. Quando a próxima abrir no Discord, os jogos aparecem aqui.</Vazio>
            ) : (
              <Volante estado={estado} modo={modo} enviando={enviando} aceso={aceso} onEnviar={(e) => cravar(e)} onEnviarVarios={cravarVarios} onErro={(m) => avisar(m, true)} />
            )}
          </section>

          <MeusPalpites estado={estado} />
          <SecaoRanking logado={Boolean(estado)} carregar={carregarRanking} />
          <SecaoCarteira logado={Boolean(estado)} carteiras={carteiras} etapa={etapa} temMetamask={temMetamask} onVerificar={verificar} onRemover={remover} />
          <Regras estado={estado} />
        </div>
      </main>

      <footer className="gutter mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 border-t border-linha py-8 text-sm text-giz-3" style={{ paddingBottom: 'calc(2rem + env(safe-area-inset-bottom, 0px))' }}>
        <span>Palpito, o bolão do Brasileirão da comunidade no Discord.</span>
        <a href="https://www.sapiensinteticos.com/" target="_blank" rel="noopener noreferrer" className="hover:text-giz">
          sapiensinteticos.com
        </a>
      </footer>
      <Toasts itens={toasts} />
    </MotionConfig>
  );
}
