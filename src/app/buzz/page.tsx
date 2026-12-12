import { Suspense } from 'react';
import type { Metadata, Viewport } from 'next';
import BuzzApp from '@/components/buzz/BuzzApp';

export const metadata: Metadata = { title: 'Showdown — team buzzer' };
export const viewport: Viewport = { themeColor: '#040820', width: 'device-width', initialScale: 1, maximumScale: 1, userScalable: false };

export default function BuzzPage() {
  return (
    <Suspense>
      <BuzzApp />
    </Suspense>
  );
}
