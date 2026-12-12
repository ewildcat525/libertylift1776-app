import type { Metadata, Viewport } from 'next'
import { Analytics } from '@vercel/analytics/next'
import { SpeedInsights } from '@vercel/speed-insights/next'
import { siteUrl } from '@/lib/site'
import { RECORD_2026_LINE } from '@/lib/record2026'
import AppEnvironment from '@/components/AppEnvironment'
import ConnectivityNotice from '@/components/ConnectivityNotice'
import './globals.css'

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#10100f',
  colorScheme: 'dark',
}

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: 'Liberty Lift 1776 — Returns July 2027',
  description: `${RECORD_2026_LINE} Liberty Lift returns July 2027.`,
  keywords: ['push-up challenge', '1776 push-ups', 'July fitness challenge', 'state fitness competition'],
  icons: {
    icon: '/favicon.svg',
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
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
    title: 'Liberty Lift 1776 — Returns July 2027',
    description: `${RECORD_2026_LINE} We go again in July 2027.`,
    images: [
      {
        url: '/og-2027.png',
        width: 1200,
        height: 630,
        alt: 'Liberty Lift 1776 returns July 2027',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Liberty Lift 1776 — Returns July 2027',
    description: `${RECORD_2026_LINE} We go again in July 2027.`,
    images: ['/og-2027.png'],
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
