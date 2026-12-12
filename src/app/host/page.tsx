import type { Metadata } from 'next';
import HostApp from '@/components/host/HostApp';

export const metadata: Metadata = { title: 'Showdown — host console' };

export default function HostPage() {
  return <HostApp />;
}
