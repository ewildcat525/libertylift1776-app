// Run with node scripts/brand-assets.cjs from the project root.
// Coordinates in brand.json match /2026, with the Anton wordmark outlined.
const fs = require('node:fs')
const sharp = require('sharp')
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
  fs.writeFileSync('public/favicon.svg', icon(49, 8))
  fs.writeFileSync('native/assets/logo.svg', icon(56, 0, null))
  fs.writeFileSync('native/web/emblem.svg', svg('0 0 43 26', mark))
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
