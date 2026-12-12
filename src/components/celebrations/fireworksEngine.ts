// A small canvas fireworks engine built for phones: every spark is a
// pre-rendered glow sprite blitted with additive blending, trails come from
// fading the previous frame instead of drawing lines, the particle count is
// capped per device, and the show runs on its own clock so a backgrounded tab
// doesn't stack up launches. The finale shell can paint text in the sky.

export type ShellKind =
  | 'peony'
  | 'chrysanthemum'
  | 'ring'
  | 'willow'
  | 'crossette'
  | 'palm'
  | 'star'
  | 'strobe'

export interface ShowCue {
  /** Show clock, ms. */
  at: number
  kind: ShellKind | 'formation'
  /** Horizontal launch point, 0–1 across the screen. Random if omitted. */
  x?: number
  /** Burst height, 0 (top) – 1 (bottom). */
  y?: number
  palette?: Palette
}

export type Palette = 'red' | 'white' | 'blue' | 'gold' | 'flag'

export interface ShowOptions {
  cues: ShowCue[]
  /** Text for 'formation' cues, e.g. "1776". */
  formation?: string
  /** Called on a big burst, so the stage can flash or buzz. */
  onBoom?: (strength: number) => void
}

const COLORS: Record<Exclude<Palette, 'flag'>, string[]> = {
  red: ['#FF3B4E', '#FF5A68', '#FF8A94'],
  white: ['#FFFFFF', '#F4EFE2', '#DCE6FF'],
  blue: ['#3F6BFF', '#5E86FF', '#9BB4FF'],
  gold: ['#FFC83D', '#FFD86B', '#FFB21F'],
}
const FLAG = [...COLORS.red, ...COLORS.white, ...COLORS.blue]

interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  decay: number
  size: number
  sprite: HTMLCanvasElement
  gravity: number
  drag: number
  strobe: boolean
  crackle: boolean
  split: boolean
  trail: number
  trailClock: number
  // Formation sparks seek a point, hang there, then fall.
  tx: number
  ty: number
  hold: number
}

interface Rocket {
  x: number
  y: number
  vx: number
  vy: number
  kind: ShowCue['kind']
  colors: string[]
  sparkClock: number
}

const rand = (a: number, b: number) => a + Math.random() * (b - a)
const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)]

export function startFireworks(canvas: HTMLCanvasElement, options: ShowOptions): () => void {
  const ctx = canvas.getContext('2d')
  if (!ctx) return () => {}

  const cores = navigator.hardwareConcurrency || 4
  const lowEnd = cores <= 4 || window.innerWidth < 420
  const MAX = lowEnd ? 1300 : 2600
  const density = lowEnd ? 0.62 : 1
  const dpr = Math.min(window.devicePixelRatio || 1, lowEnd ? 1.5 : 2)

  let W = 0
  let H = 0
  let S = 1 // burst scale for the viewport
  const resize = () => {
    W = window.innerWidth
    H = window.innerHeight
    canvas.width = Math.round(W * dpr)
    canvas.height = Math.round(H * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    S = Math.max(0.5, Math.min(1.05, (Math.min(W, H * 0.75) / 900) * 1.35))
  }
  resize()
  window.addEventListener('resize', resize)

  // Glow sprites, one per color, rendered once.
  const sprites = new Map<string, HTMLCanvasElement>()
  const sprite = (color: string) => {
    let s = sprites.get(color)
    if (s) return s
    s = document.createElement('canvas')
    s.width = s.height = 64
    const g = s.getContext('2d')!
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32)
    grad.addColorStop(0, '#FFFFFF')
    grad.addColorStop(0.14, color)
    grad.addColorStop(0.38, hexA(color, 0.42))
    grad.addColorStop(1, hexA(color, 0))
    g.fillStyle = grad
    g.fillRect(0, 0, 64, 64)
    sprites.set(color, s)
    return s
  }

  const particles: Particle[] = []
  const rockets: Rocket[] = []

  const spawn = (x: number, y: number, vx: number, vy: number, color: string, o: Partial<Particle> = {}) => {
    if (particles.length >= MAX) return
    particles.push({
      x,
      y,
      vx,
      vy,
      life: 1,
      decay: rand(0.011, 0.017),
      size: 3.4,
      sprite: sprite(color),
      gravity: 0.05,
      drag: 0.968,
      strobe: false,
      crackle: false,
      split: false,
      trail: 0,
      trailClock: 0,
      tx: NaN,
      ty: NaN,
      hold: 0,
      ...o,
    })
  }

  const colorsFor = (p?: Palette) => (!p ? pick([FLAG, COLORS.red, COLORS.white, COLORS.blue, COLORS.gold]) : p === 'flag' ? FLAG : COLORS[p])

  // Text points for the formation shell, sampled from the brand face.
  let formationPoints: { x: number; y: number }[] | null = null
  const sampleFormation = () => {
    const text = options.formation
    if (!text) return []
    const off = document.createElement('canvas')
    const targetW = Math.min(W * 0.84, 620)
    const fs = Math.min(H * 0.26, (targetW / Math.max(text.length, 2)) * 1.9)
    off.width = Math.ceil(targetW + 40)
    off.height = Math.ceil(fs * 1.2)
    const o = off.getContext('2d')!
    o.font = `${fs}px "Bebas Neue", Impact, "Arial Narrow", sans-serif`
    const measured = o.measureText(text).width
    const fit = Math.min(1, targetW / measured)
    o.font = `${fs * fit}px "Bebas Neue", Impact, "Arial Narrow", sans-serif`
    o.textAlign = 'center'
    o.textBaseline = 'middle'
    o.fillStyle = '#fff'
    o.fillText(text, off.width / 2, off.height / 2)
    const data = o.getImageData(0, 0, off.width, off.height).data
    const pts: { x: number; y: number }[] = []
    const step = lowEnd ? 5 : 4
    for (let y = 0; y < off.height; y += step) {
      for (let x = 0; x < off.width; x += step) {
        if (data[(y * off.width + x) * 4 + 3] > 140) pts.push({ x: x - off.width / 2, y: y - off.height / 2 })
      }
    }
    const cap = lowEnd ? 520 : 900
    for (let i = pts.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[pts[i], pts[j]] = [pts[j], pts[i]]
    }
    return pts.slice(0, cap)
  }
  // Warm the font so the sample uses Bebas, not the fallback.
  if (options.formation && document.fonts?.load) {
    document.fonts.load('100px "Bebas Neue"').catch(() => {})
  }

  const launch = (cue: ShowCue) => {
    const x = (cue.x ?? rand(0.18, 0.82)) * W
    const burstY = (cue.y ?? rand(0.16, 0.4)) * H
    const g = 0.16
    const h = H + 10 - burstY
    rockets.push({
      x,
      y: H + 10,
      vx: cue.kind === 'formation' ? 0 : rand(-0.6, 0.6),
      vy: -Math.sqrt(2 * g * h),
      kind: cue.kind,
      colors: colorsFor(cue.palette),
      sparkClock: 0,
    })
  }

  const burst = (r: Rocket) => {
    const { x, y, colors, kind } = r
    const n = (count: number) => Math.round(count * density)
    const sp = S
    options.onBoom?.(kind === 'formation' ? 1 : kind === 'willow' || kind === 'chrysanthemum' ? 0.7 : 0.45)
    flashes.push({ x, y, life: 1, color: colors[0], big: kind === 'formation' })

    switch (kind) {
      case 'ring': {
        const count = n(70)
        const tilt = rand(0.35, 1)
        const rot = rand(0, Math.PI)
        for (let i = 0; i < count; i++) {
          const a = (i / count) * Math.PI * 2
          const ex = Math.cos(a) * 7.2 * sp
          const ey = Math.sin(a) * 7.2 * sp * tilt
          spawn(x, y, ex * Math.cos(rot) - ey * Math.sin(rot), ex * Math.sin(rot) + ey * Math.cos(rot), colors[i % colors.length], { decay: rand(0.012, 0.016), size: 3.6 })
        }
        // A tight white heart inside the ring
        for (let i = 0; i < n(24); i++) spawn(x, y, rand(-1.4, 1.4) * sp, rand(-1.4, 1.4) * sp, '#FFFFFF', { size: 2.6, strobe: true })
        break
      }
      case 'willow': {
        for (let i = 0; i < n(110); i++) {
          const a = rand(0, Math.PI * 2)
          const v = rand(2, 7.5) * sp
          spawn(x, y, Math.cos(a) * v, Math.sin(a) * v, pick(COLORS.gold), {
            gravity: 0.035,
            drag: 0.976,
            decay: rand(0.0055, 0.0085),
            size: 3,
            trail: 7,
          })
        }
        break
      }
      case 'crossette': {
        for (let i = 0; i < n(18); i++) {
          const a = (i / 18) * Math.PI * 2 + rand(-0.1, 0.1)
          const v = rand(6, 8) * sp
          spawn(x, y, Math.cos(a) * v, Math.sin(a) * v, pick(colors), { split: true, decay: 0.02, size: 4 })
        }
        break
      }
      case 'palm': {
        const arms = 8
        for (let i = 0; i < arms; i++) {
          const a = (i / arms) * Math.PI * 2 - Math.PI / 2 + rand(-0.12, 0.12)
          for (let k = 0; k < 6; k++) {
            const v = (6.6 + k * 0.32) * sp
            spawn(x, y, Math.cos(a) * v, Math.sin(a) * v, pick(COLORS.gold), {
              size: 4.6 - k * 0.3,
              decay: 0.0105,
              drag: 0.972,
              gravity: 0.045,
              trail: 4,
            })
          }
        }
        break
      }
      case 'star': {
        // A five-point star, pointing up.
        const count = n(100)
        for (let i = 0; i < count; i++) {
          const t = (i / count) * 10
          const seg = Math.floor(t)
          const f = t - seg
          const p0 = starVertex(seg)
          const p1 = starVertex(seg + 1)
          const dx = p0.x + (p1.x - p0.x) * f
          const dy = p0.y + (p1.y - p0.y) * f
          spawn(x, y, dx * 7.6 * sp, dy * 7.6 * sp, i % 3 === 0 ? '#FFFFFF' : colors[0], { decay: 0.0125, size: 3.6, gravity: 0.03 })
        }
        break
      }
      case 'strobe': {
        for (let i = 0; i < n(90); i++) {
          const a = rand(0, Math.PI * 2)
          const v = rand(1.5, 7) * sp
          spawn(x, y, Math.cos(a) * v, Math.sin(a) * v, '#FFFFFF', { strobe: true, crackle: true, decay: rand(0.012, 0.02), size: 2.8 })
        }
        break
      }
      case 'chrysanthemum': {
        for (let i = 0; i < n(130); i++) {
          const a = rand(0, Math.PI * 2)
          const v = Math.sqrt(Math.random()) * 8.2 * sp
          spawn(x, y, Math.cos(a) * v, Math.sin(a) * v, pick(colors), { trail: 5, decay: rand(0.01, 0.014), size: 3.2 })
        }
        break
      }
      case 'formation': {
        const pts = (formationPoints ??= sampleFormation())
        const cx = W / 2
        const cy = y
        pts.forEach((p, i) => {
          const a = rand(0, Math.PI * 2)
          const v = rand(4, 11) * sp
          spawn(cx, cy, Math.cos(a) * v, Math.sin(a) * v, i % 4 === 0 ? '#FFFFFF' : pick(COLORS.gold), {
            tx: cx + p.x,
            ty: cy + p.y,
            hold: rand(105, 125),
            size: i % 4 === 0 ? 2.4 : 3.1,
            strobe: i % 4 === 0,
            decay: rand(0.012, 0.02),
          })
        })
        // Red and blue rings frame the number as it forms
        for (const [c, v] of [[COLORS.red, 10.5], [COLORS.blue, 8.5]] as const) {
          for (let i = 0; i < n(60); i++) {
            const a = (i / n(60)) * Math.PI * 2
            spawn(cx, cy, Math.cos(a) * v * sp, Math.sin(a) * v * sp * 0.62, pick(c), { decay: 0.014, size: 3.4 })
          }
        }
        break
      }
      default: {
        // peony
        for (let i = 0; i < n(120); i++) {
          const a = rand(0, Math.PI * 2)
          const v = Math.sqrt(Math.random()) * 7.8 * sp
          spawn(x, y, Math.cos(a) * v, Math.sin(a) * v, pick(colors), { strobe: Math.random() < 0.18 })
        }
      }
    }
  }

  const flashes: { x: number; y: number; life: number; color: string; big: boolean }[] = []

  const cues = [...options.cues].sort((a, b) => a.at - b.at)
  let cueIndex = 0
  let clock = 0
  let frame = 0
  let last = performance.now()
  let raf = 0

  const tick = (now: number) => {
    const dt = Math.min(now - last, 50) / 16.667
    last = now
    clock += dt * 16.667
    frame++

    while (cueIndex < cues.length && cues[cueIndex].at <= clock) launch(cues[cueIndex++])

    // Fade the last frame toward transparent: long-exposure trails for free.
    ctx.globalCompositeOperation = 'destination-out'
    ctx.globalAlpha = 1
    ctx.fillStyle = `rgba(0,0,0,${1 - Math.pow(0.74, dt)})`
    ctx.fillRect(0, 0, W, H)
    ctx.globalCompositeOperation = 'lighter'

    for (let i = flashes.length - 1; i >= 0; i--) {
      const f = flashes[i]
      const R = (f.big ? Math.max(W, H) * 0.7 : Math.min(W, H) * 0.42) * (1.2 - f.life * 0.2)
      ctx.globalAlpha = f.life * (f.big ? 0.32 : 0.16)
      ctx.drawImage(sprite(f.color), f.x - R, f.y - R, R * 2, R * 2)
      f.life -= 0.12 * dt
      if (f.life <= 0) flashes.splice(i, 1)
    }

    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i]
      r.x += r.vx * dt
      r.y += r.vy * dt
      r.vy += 0.16 * dt
      r.sparkClock += dt
      if (r.sparkClock > 1) {
        r.sparkClock = 0
        spawn(r.x + rand(-1, 1), r.y + 4, rand(-0.5, 0.5), rand(0.5, 1.6), '#FFD9A0', { size: 2, decay: 0.05, gravity: 0.02, drag: 0.94 })
      }
      ctx.globalAlpha = 1
      ctx.drawImage(sprite('#FFE7B8'), r.x - 6, r.y - 6, 12, 12)
      if (r.vy >= -0.4) {
        rockets.splice(i, 1)
        burst(r)
      }
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i]
      if (!Number.isNaN(p.tx) && p.hold > 0) {
        // Seek the formation point with a critically-damped pull, then hang.
        p.vx = p.vx * Math.pow(0.82, dt) + (p.tx - p.x) * 0.024 * dt
        p.vy = p.vy * Math.pow(0.82, dt) + (p.ty - p.y) * 0.024 * dt
        p.x += p.vx * dt
        p.y += p.vy * dt
        p.hold -= dt
        if (p.hold <= 0) {
          p.vx = rand(-0.3, 0.3)
          p.vy = rand(-0.2, 0.4)
          p.gravity = 0.03
          p.drag = 0.97
        }
      } else {
        const d = Math.pow(p.drag, dt)
        p.vx *= d
        p.vy *= d
        p.vy += p.gravity * dt
        p.x += p.vx * dt
        p.y += p.vy * dt
        p.life -= p.decay * dt
      }

      if (p.trail && (p.trailClock += dt) > p.trail) {
        p.trailClock = 0
        spawn(p.x, p.y, p.vx * 0.1, p.vy * 0.1, '#FFB547', { size: 1.7, decay: 0.03, gravity: 0.03, drag: 0.9 })
      }

      if (p.split && p.life < 0.5) {
        p.split = false
        for (let k = 0; k < 4; k++) {
          const a = (k / 4) * Math.PI * 2 + Math.PI / 4
          spawn(p.x, p.y, Math.cos(a) * 2.6 * S + p.vx * 0.3, Math.sin(a) * 2.6 * S + p.vy * 0.3, '#FFFFFF', { life: 0.7, decay: 0.026, size: 2.6 })
        }
      }

      if (p.life <= 0) {
        if (p.crackle && Math.random() < 0.7) {
          for (let k = 0; k < 2; k++) spawn(p.x, p.y, rand(-1.4, 1.4), rand(-1.4, 1.4), '#FFF6D8', { life: 0.5, decay: 0.08, size: 3.4, gravity: 0 })
        }
        particles[i] = particles[particles.length - 1]
        particles.pop()
        continue
      }

      const flicker = p.strobe ? ((frame + i) % 6 < 3 ? 1 : 0.15) : 1
      const s = p.size * (0.45 + 0.55 * p.life) * 2.4
      ctx.globalAlpha = Math.min(1, p.life * 1.25) * flicker
      ctx.drawImage(p.sprite, p.x - s, p.y - s, s * 2, s * 2)
    }

    raf = requestAnimationFrame(tick)
  }
  raf = requestAnimationFrame(tick)

  return () => {
    cancelAnimationFrame(raf)
    window.removeEventListener('resize', resize)
  }
}

function starVertex(i: number) {
  const k = ((i % 10) + 10) % 10
  const r = k % 2 === 0 ? 1 : 0.42
  const a = -Math.PI / 2 + (k * Math.PI) / 5
  return { x: Math.cos(a) * r, y: Math.sin(a) * r }
}

function hexA(hex: string, a: number) {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`
}
