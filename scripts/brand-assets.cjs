// Run with node scripts/brand-assets.cjs from the project root.
// Coordinates in brand.json match /2026, with the Anton wordmark outlined.
const fs = require('node:fs')
// The lockfile installs sharp under Next. Resolve it from there even when hoisted.
const sharp = require('node:module').createRequire(require.resolve('next/package.json'))('sharp')
const art = require('../src/lib/brand.json')

function svg(viewBox, content) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">\n${content}\n</svg>\n`
}

function artwork(keys, ink) {
  return keys.map(key => {
    const fill = ink || (key === 'star' || key === 'name' ? art.ivory : art.red)
    return `  <path fill="${fill}" d="${art[key]}"/>`
  }).join('\n')
}

const emblem = ['star', 'stripes']
const full = [...emblem, 'name', 'year']
const logo = svg('0 0 214 26', artwork(full))
const mark = artwork(emblem)
// Draw on a 16px grid so the three stripes stay distinct in a browser tab.
const favicon = svg('0 0 16 16', `  <defs>
    <clipPath id="tile"><rect width="16" height="16" rx="3.5"/></clipPath>
  </defs>
  <g clip-path="url(#tile)">
    <rect width="16" height="16" fill="#101014"/>
    <path fill="#fff8e9" d="M5.4 1 6.8 4 10.1 4.35 7.6 6.55 8.25 9.9 5.4 8.2 2.5 9.9 3.2 6.55 .7 4.35 4 4Z"/>
    <path fill="#ff3541" d="M12 2H16V5H10.8ZM10.8 7H16V10H9.6ZM2 12H16V16H.4Z"/>
  </g>`)

// ICO supports embedded PNGs. Keep the standard /favicon.ico fallback in
// sync with the SVG for browsers and bookmark tools that request it directly.
async function buildFavicon() {
  fs.writeFileSync('public/favicon.svg', favicon)
  const sizes = [16, 32, 48]
  const images = await Promise.all(sizes.map(size =>
    sharp(Buffer.from(favicon)).resize(size).png().toBuffer()
  ))
  const header = Buffer.alloc(6 + images.length * 16)
  header.writeUInt16LE(1, 2) // icon
  header.writeUInt16LE(images.length, 4)
  let offset = header.length
  images.forEach((image, i) => {
    const entry = 6 + i * 16
    header[entry] = header[entry + 1] = sizes[i]
    header.writeUInt16LE(1, entry + 4) // planes
    header.writeUInt16LE(32, entry + 6) // bits per pixel
    header.writeUInt32LE(image.length, entry + 8)
    header.writeUInt32LE(offset, entry + 12)
    offset += image.length
  })
  fs.writeFileSync('public/favicon.ico', Buffer.concat([header, ...images]))
}

const icon = (side, radius = 0, background = '#0e0e0e') => {
  const x = (43 - side) / 2
  const y = (26 - side) / 2
  const rect = background ? `  <rect x="${x}" y="${y}" width="${side}" height="${side}" rx="${radius}" fill="${background}"/>\n` : ''
  return svg(`${x} ${y} ${side} ${side}`, rect + mark)
}

async function build() {
  fs.mkdirSync('public/brand', { recursive: true })
  fs.writeFileSync('public/brand/liberty-lift.svg', logo)
  fs.writeFileSync('public/brand/emblem.svg', svg('0 0 43 26', mark))
  fs.writeFileSync('public/brand/liberty-lift-mono.svg', svg('0 0 214 26', artwork(full, '#000000')))
  fs.writeFileSync('public/brand/emblem-mono.svg', svg('0 0 43 26', artwork(emblem, '#000000')))
  await buildFavicon()
  await sharp(Buffer.from(logo)).resize(642).png().toFile('public/brand/liberty-lift.png')
  for (const [file, size, side] of [
    ['apple-touch-icon', 180, 56],
    ['icons/icon-192', 192, 56],
    ['icons/icon-512', 512, 64], // Android maskable safe circle
  ]) {
    await sharp(Buffer.from(icon(side))).resize(size).removeAlpha().png().toFile(`public/${file}.png`)
  }
}

build().catch(error => { console.error(error); process.exitCode = 1 })
