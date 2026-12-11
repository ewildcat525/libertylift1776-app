import type { Metadata } from 'next'

// Company spaces are members-only: keep them out of search results.
export const metadata: Metadata = {
  title: 'Company board',
  robots: { index: false, follow: false },
}

export default function CompanyLayout({ children }: { children: React.ReactNode }) {
  return children
}
