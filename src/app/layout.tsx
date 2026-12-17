import type { Metadata, Viewport } from 'next'
import { Analytics } from '@vercel/analytics/next'
import { SpeedInsights } from '@vercel/speed-insights/next'
import { siteUrl } from '@/lib/site'
import AppEnvironment from '@/components/AppEnvironment'
import ConnectivityNotice from '@/components/ConnectivityNotice'
import './globals.css'
import '@/components/boards.css'

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#10100f',
  colorScheme: 'dark',
}

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: 'Liberty Lift 1776 — The July push-up challenge',
  description: 'Log 1,776 push-ups in July. Explore results by season.',
  keywords: ['push-up challenge', '1776 push-ups', 'July fitness challenge', 'state fitness competition'],
  icons: {
    icon: [
      { url: '/favicon.ico?v=3', sizes: '16x16 32x32 48x48', type: 'image/x-icon' },
      { url: '/favicon.svg?v=3', sizes: 'any', type: 'image/svg+xml' },
    ],
    apple: [{ url: '/apple-touch-icon.png?v=2', sizes: '180x180', type: 'image/png' }],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Liberty Lift',
  },
  formatDetection: {
    telephone: false,
  },
  openGraph: {
    type: 'website',
    url: '/',
    siteName: 'Liberty Lift 1776',
    title: 'Liberty Lift 1776 — The July push-up challenge',
    description: 'Log 1,776 push-ups in July. Explore results by season.',
    images: [
      {
        url: '/brand/july-2027.jpg',
        width: 1200,
        height: 630,
        alt: 'Liberty Lift 1776 · July 2027',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Liberty Lift 1776 — The July push-up challenge',
    description: 'Log 1,776 push-ups in July. Explore results by season.',
    images: ['/brand/july-2027.jpg'],
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          id="app-environment"
          dangerouslySetInnerHTML={{
            __html: "document.documentElement.dataset.appEnvironment=(window.matchMedia('(display-mode: standalone)').matches||window.navigator.standalone===true)?'standalone':'browser'",
          }}
        />
      </head>
      <body className="liberty-bg min-h-screen">
        <AppEnvironment />
        <ConnectivityNotice />
        {children}
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  )
}
