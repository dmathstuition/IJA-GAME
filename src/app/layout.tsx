import type { Metadata, Viewport } from 'next';
import { Bebas_Neue, Outfit } from 'next/font/google';
import { PwaRegister } from '@/components/Pwa';
import './globals.css';

const display = Bebas_Neue({ subsets: ['latin'], weight: '400', variable: '--font-display', display: 'swap' });
const body = Outfit({ subsets: ['latin'], weight: ['400', '500', '600', '700', '800', '900'], variable: '--font-body', display: 'swap' });

export const metadata: Metadata = {
  title: 'Showdown — live quiz competition engine',
  description:
    'Free, broadcast-style quiz competitions: buzzer, multiple-choice, rapid-fire and theory rounds with a cinematic audience display. Works offline on one laptop, or online with phones.',
  applicationName: 'Showdown',
  appleWebApp: { capable: true, title: 'Showdown', statusBarStyle: 'black-translucent' },
};

export const viewport: Viewport = { themeColor: '#030720' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body>
        {children}
        <PwaRegister />
      </body>
    </html>
  );
}
