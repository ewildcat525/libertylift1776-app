import art from '@/lib/brand.json'

// The Anton lettering is outlined so browser and Next ImageResponse render
// the same mark without waiting on an external font.
export function BrandArtwork({ width = 214 }: { width?: number }) {
  return (
    <svg width={width} height={width * 26 / 214} viewBox="0 0 214 26" aria-hidden="true">
      <path fill={art.ivory} d={art.star} />
      <path fill={art.red} d={art.stripes} />
      <path fill={art.ivory} d={art.name} />
      <path fill={art.red} d={art.year} />
    </svg>
  )
}

export function Emblem({ mono = false }: { mono?: boolean }) {
  return (
    <svg width="43" height="26" viewBox="0 0 43 26" aria-hidden="true">
      <path fill={mono ? 'currentColor' : art.ivory} d={art.star} />
      <path fill={mono ? 'currentColor' : art.red} d={art.stripes} />
    </svg>
  )
}
