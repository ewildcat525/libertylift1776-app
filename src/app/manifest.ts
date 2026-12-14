import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Liberty Lift 1776',
    short_name: 'Liberty Lift',
    description: 'Complete 1776 push-ups in July. One nation. One month. One challenge.',
    start_url: '/dashboard',
    display: 'standalone',
    background_color: '#0e0e0e',
    theme_color: '#B22234',
    icons: [
      {
        src: '/icons/icon-192.png?v=2',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-512.png?v=2',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
      {
        src: '/favicon.svg?v=3',
        sizes: 'any',
        type: 'image/svg+xml',
        purpose: 'any',
      },
    ],
  }
}
