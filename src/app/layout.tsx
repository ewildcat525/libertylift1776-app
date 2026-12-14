import type { Metadata, Viewport } from 'next'
import { Analytics } from '@vercel/analytics/next'
import { SpeedInsights } from '@vercel/speed-insights/next'
import { siteUrl } from '@/lib/site'
import AppEnvironment from '@/components/AppEnvironment'
import NativeBridge from '@/components/NativeBridge'
import ConnectivityNotice from '@/components/ConnectivityNotice'
import NativeAppNavigation from '@/components/NativeAppNavigation'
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
  description: '219 patriots. 357,879 push-ups. Liberty Lift returns July 2027.',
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
    title: 'Liberty Lift 1776 — Returns July 2027',
    description: '219 patriots. 357,879 push-ups. We go again in July 2027.',
    images: [
      {
        url: '/brand/july-2027.jpg',
        width: 1200,
        height: 630,
        alt: 'Liberty Lift 1776 returns July 2027',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Liberty Lift 1776 — Returns July 2027',
    description: '219 patriots. 357,879 push-ups. We go again in July 2027.',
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
            __html: "document.documentElement.dataset.appEnvironment=(window.__LIBERTY_LIFT_NATIVE__===true||window.Capacitor?.isNativePlatform?.()||navigator.userAgent.includes('LibertyLiftNative/'))?'native':((window.matchMedia('(display-mode: standalone)').matches||window.navigator.standalone===true)?'standalone':'browser')",
          }}
        />
      </head>
      <body className="liberty-bg min-h-screen">
        <AppEnvironment />
        <NativeBridge />
        <ConnectivityNotice />
        {children}
        <NativeAppNavigation />
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  )
}
