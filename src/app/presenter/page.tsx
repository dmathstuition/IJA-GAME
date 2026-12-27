import { Suspense } from 'react';
import type { Metadata, Viewport } from 'next';
import PresenterApp from '@/components/podium/PresenterApp';

export const metadata: Metadata = { title: 'Showdown — presenter', robots: { index: false } };
export const viewport: Viewport = { themeColor: '#040820', width: 'device-width', initialScale: 1 };

export default function PresenterPage() {
  return (
    <Suspense>
      <PresenterApp />
    </Suspense>
  );
}
