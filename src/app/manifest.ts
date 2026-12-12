import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Showdown — live quiz competitions',
    short_name: 'Showdown',
    description: 'Broadcast-style quiz competitions with buzzers, a cinematic audience display and phone buzzers. Works offline at the venue.',
    start_url: '/host',
    scope: '/',
    display: 'standalone',
    orientation: 'any',
    background_color: '#030720',
    theme_color: '#030720',
    categories: ['education', 'entertainment'],
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      { name: 'Host console', url: '/host' },
      { name: 'Audience display', url: '/display' },
      { name: 'Team buzzer', url: '/buzz' },
    ],
  };
}
