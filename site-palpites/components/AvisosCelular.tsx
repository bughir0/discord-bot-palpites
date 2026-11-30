'use client';
import { Bell, BellOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import { chavePush, inscreverPush, sairPush } from '@/lib/api';
import { useT } from '@/lib/i18n';

/** Chave VAPID (base64url) para o formato que o navegador pede. */
function chaveBytes(b64: string) {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4);
  const bin = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

type Estado = 'indisponivel' | 'desligado' | 'ligado' | 'ocupado';

/**
 * Sino no topo: liga os avisos no celular ("jogo começando sem palpite seu").
 * Só aparece quando o navegador aceita notificações e o site tem o service worker (no Vercel).
 */
export function AvisosCelular({ avisar }: { avisar: (texto: string, erro?: boolean) => void }) {
  const t = useT();
  const [estado, setEstado] = useState<Estado>('indisponivel');

  useEffect(() => {
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return;
    navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .then(async (reg) => setEstado((await reg.pushManager.getSubscription()) ? 'ligado' : 'desligado'))
      .catch(() => setEstado('indisponivel'));
  }, []);

  if (estado === 'indisponivel') {
    const ios = typeof navigator !== 'undefined' && /iphone|ipad/i.test(navigator.userAgent);
    const instalado = typeof window !== 'undefined' && window.matchMedia?.('(display-mode: standalone)').matches;
    if (!ios || instalado) return null;
    return (
      <button
        onClick={() => avisar(t.iphoneComo)}
        className="rounded-md p-2 text-giz-3 transition-colors hover:bg-white/5 hover:text-giz"
        aria-label={t.iphoneAria}
      >
        <BellOff size={16} />
      </button>
    );
  }

  async function alternar() {
    setEstado('ocupado');
    try {
      const reg = await navigator.serviceWorker.ready;
      const atual = await reg.pushManager.getSubscription();
      if (atual) {
        await sairPush(atual.endpoint).catch(() => null);
        await atual.unsubscribe();
        setEstado('desligado');
        avisar(t.avisosDesligados);
        return;
      }
      if ((await Notification.requestPermission()) !== 'granted') {
        setEstado('desligado');
        avisar(t.semPermissao, true);
        return;
      }
      const chave = await chavePush();
      if (!chave) throw new Error(t.pushIndisponivel);
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chaveBytes(chave) });
      await inscreverPush(sub.toJSON());
      setEstado('ligado');
      avisar(t.avisosLigadosMsg);
    } catch (e) {
      setEstado('desligado');
      avisar(e instanceof Error ? e.message : t.falhaAvisos, true);
    }
  }

  const ligado = estado === 'ligado';
  return (
    <button
      onClick={alternar}
      disabled={estado === 'ocupado'}
      className={`flex items-center gap-1.5 rounded-md px-2.5 py-2 text-sm transition-colors hover:bg-white/5 disabled:opacity-50 ${ligado ? 'text-placar' : 'text-giz-3 hover:text-giz'}`}
      aria-pressed={ligado}
      title={ligado ? t.desligarAvisos : t.avisarCelular}
    >
      {ligado ? <Bell size={16} /> : <BellOff size={16} />}
      <span className="hidden lg:inline">{ligado ? t.avisosLigados : t.avisos}</span>
    </button>
  );
}
