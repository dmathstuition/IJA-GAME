import { Suspense } from 'react';
import type { Metadata, Viewport } from 'next';
import PodiumApp from '@/components/podium/PodiumApp';

export const metadata: Metadata = { title: 'Showdown — podium screen' };
export const viewport: Viewport = { themeColor: '#040820', width: 'device-width', initialScale: 1, maximumScale: 1, userScalable: false };

export default function PodiumPage() {
  return (
    <Suspense>
      <PodiumApp />
    </Suspense>
  );
}
