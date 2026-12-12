import { Suspense } from 'react';
import type { Metadata } from 'next';
import DisplayApp from '@/components/display/DisplayApp';

export const metadata: Metadata = { title: 'Showdown — audience display' };

export default function DisplayPage() {
  return (
    <Suspense>
      <DisplayApp />
    </Suspense>
  );
}
