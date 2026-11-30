import type { Metadata, Viewport } from 'next';
import { Big_Shoulders, Doto, Instrument_Sans } from 'next/font/google';
import './globals.css';
import { cn } from '@/lib/utils';

/* Títulos com cara de placa de estádio; texto limpo; números em pontos de LED (só no placar). */
const titulo = Big_Shoulders({ subsets: ['latin'], weight: ['600', '800', '900'], variable: '--font-titulo-face' });
const texto = Instrument_Sans({ subsets: ['latin'], variable: '--font-texto-face' });
const led = Doto({ subsets: ['latin'], weight: ['700', '900'], variable: '--font-led-face' });

export const metadata: Metadata = {
  title: 'Palpito · Palpites do Brasileirão',
  description: 'Crave o placar da rodada do Brasileirão: Palpito Grátis, Pimentinhas e CHZ/Fan Token, com a mesma conta do Discord.',
  manifest: '/manifest.webmanifest',
  icons: { apple: '/icone-192.png' },
  appleWebApp: { capable: true, title: 'Palpito', statusBarStyle: 'black-translucent' },
};

export const viewport: Viewport = {
  themeColor: '#05110C',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={cn('dark', titulo.variable, texto.variable, led.variable)}>
      <body>{children}</body>
    </html>
  );
}
