import Link from 'next/link'
import { BrandArtwork, Emblem } from './BrandArtwork'

export default function Brand({ className = '' }: { className?: string }) {
  return (
    <Link href="/" className={`liberty-brand ${className}`} aria-label="Liberty Lift 1776 home">
      <BrandArtwork />
      <Emblem />
    </Link>
  )
}
