import {Pulse} from "../../Pulse"
import {HeightTape} from "../../Live"
"use client"

import {Story,Explore,FAQ} from "../../Story"
import * as React from "react"

import {Permissions, Verify} from "../../Permissions"

export type SwitchboardFolioTemplateProps = {
  /** Minimum height of the hero. A definite length, never a percentage. */
  height?: string
  /** The word the board spells, in the characters the board knows ($ R A L P H X). */
  word?: string
  name?: string
  /** Stylesheet for the three web fonts. Pass "" to use the system fallbacks. */
  fontHref?: string
  className?: string
  style?: React.CSSProperties
}

const FONT_HREF =
  "https://fonts.googleapis.com/css2?family=Funnel+Display:wght@500;600&family=Funnel+Sans:wght@400;500&family=Martian+Mono:wght@400;500&display=swap"
const DISPLAY = "\"Funnel Display\",\"Funnel Sans\",\"Segoe UI\",system-ui,sans-serif"
const SANS = "\"Funnel Sans\",\"Segoe UI\",system-ui,sans-serif"
const MONO = "\"Martian Mono\",ui-monospace,\"SF Mono\",Menlo,Consolas,monospace"

const useIso = typeof window !== "undefined" ? React.useLayoutEffect : React.useEffect

// #region motion
/* Pure helpers, lifted out and run by tests/switchboard-folio-template.test.mjs. */

export function clamp01(x: number): number {
  return x < 0 ? 0 : x > 1 ? 1 : x
}

/** Frame-rate independent approach of cur to target, with time constant tau seconds. */
export function damp(cur: number, target: number, dt: number, tau: number): number {
  return cur + (target - cur) * (1 - Math.exp(-dt / tau))
}

export function easeInOut(t: number): number {
  const x = clamp01(t)
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2
}

/** How long one switch takes to flip, in seconds. */
export const FLIP = 0.34

/** Hand-drawn letters, 7 switches wide and 11 tall, two-switch strokes. */
export const GLYPHS: Record<string, string[]> = {
  "$": ["...#...",".#####.","#######","##.#...","######.",".#####.","...#.##","...#.##","#######",".#####.","...#..."],
  L: [...Array(9).fill("##....."),"#######","#######"],
  P: ["######.","#######","##...##","##...##","#######","######.",...Array(5).fill("##.....")],
  X: ["##...##","##...##",".##.##.",".##.##.","..###..","..###..","..###..",".##.##.",".##.##.","##...##","##...##"],
  H: ["##...##", "##...##", "##...##", "##...##", "#######", "#######", "##...##", "##...##", "##...##", "##...##", "##...##"],
  A: ["..###..", ".#####.", "###.###", "##...##", "##...##", "#######", "#######", "##...##", "##...##", "##...##", "##...##"],
  R: ["######.", "#######", "##...##", "##...##", "#######", "######.", "##.##..", "##..##.", "##..##.", "##...##", "##...##"],
}
export const GW = 7
export const GH = 11

export type Rect = { x: number; y: number; w: number; h: number }
export type BoardLayout = {
  /** Cell pitch in device pixels (a whole number) and in CSS pixels. */
  pDev: number
  pitch: number
  cols: number
  rows: number
  /** Grid origin in CSS pixels (the top-left of cell 0,0). */
  ox: number
  oy: number
  /** Letter cells, as row * cols + col. */
  lit: number[]
  /** Cells the copy keeps empty. */
  quiet: Uint8Array
  /** Bounding box of the word in CSS pixels. */
  word: Rect
  lines: number
}

/** The word as a bitmap: one line when there is room, else split over two lines. */
export function wordBitmap(word: string, lines: number): { w: number; h: number; on: [number, number][] } {
  const letters = Array.from(word.toUpperCase()).filter((ch) => GLYPHS[ch])
  const per = lines === 1 ? letters.length : Math.ceil(letters.length / 2)
  const rowsOf = [letters.slice(0, per), letters.slice(per)].filter((r) => r.length)
  const w = Math.max(...rowsOf.map((r) => r.length * GW + (r.length - 1)))
  const h = rowsOf.length * GH + (rowsOf.length - 1) * 2
  const on: [number, number][] = []
  rowsOf.forEach((r, li) => {
    const lw = r.length * GW + (r.length - 1)
    const x0 = Math.floor((w - lw) / 2)
    r.forEach((ch, i) => {
      GLYPHS[ch].forEach((row, y) => {
        for (let x = 0; x < GW; x++) if (row[x] === "#") on.push([x0 + i * (GW + 1) + x, li * (GH + 2) + y])
      })
    })
  })
  return { w, h, on }
}

const hit = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h

/** Lays the board out over a W x H hero. `quiet` are the copy's boxes in hero CSS pixels: the board leaves
    every cell that touches one empty, and the word sits in the free band between the top and bottom copy. */
export function layoutBoard(W: number, H: number, quiet: Rect[], dpr: number, word: string): BoardLayout {
  // on phones the copy spans the column, so its quiet zones run edge to edge (no slivers of switches beside it)
  if (W < 600) quiet = quiet.map((q) => ({ x: 0, y: q.y, w: W, h: q.h }))
  const top = quiet.filter((q) => q.y + q.h / 2 < H / 2)
  const bottom = quiet.filter((q) => q.y + q.h / 2 >= H / 2)
  const bandTop = Math.max(0, ...top.map((q) => q.y + q.h))
  const bandBottom = Math.min(H, ...bottom.map((q) => q.y))
  const band = Math.max(40, bandBottom - bandTop)
  let best: { pitch: number; lines: number } = { pitch: 0, lines: 1 }
  for (const lines of [1, 2]) {
    const bm = wordBitmap(word, lines)
    const pw = (W * (lines === 1 ? 0.9 : 0.86)) / bm.w
    const ph = band / (bm.h + 2)
    const p = Math.min(pw, ph, 34)
    // the name reads best on one line: stack it only when that makes the switches clearly bigger (phones)
    if (p > best.pitch * 1.35) best = { pitch: p, lines }
  }
  const pDev = Math.max(6, Math.floor(best.pitch * dpr))
  const pitch = pDev / dpr
  const bm = wordBitmap(word, best.lines)
  const cols = Math.floor(W / pitch)
  const ox = (W - cols * pitch) / 2
  // rows are placed so the word is centred in the band, then the grid repeats up and down from it
  const wordTopWanted = bandTop + (band - bm.h * pitch) / 2
  const firstRow = Math.ceil(wordTopWanted / pitch)
  const oy = wordTopWanted - firstRow * pitch
  const rows = Math.floor((H - oy) / pitch)
  const c0 = Math.floor((cols - bm.w) / 2)
  const quietMask = new Uint8Array(cols * rows)
  const pad = pitch * 0.9
  const zones = quiet.map((q) => ({ x: q.x - pad, y: q.y - pad, w: q.w + pad * 2, h: q.h + pad * 2 }))
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const cell = { x: ox + c * pitch, y: oy + r * pitch, w: pitch, h: pitch }
      if (cell.y < 0 || zones.some((z) => hit(cell, z))) quietMask[r * cols + c] = 1
    }
  const lit: number[] = []
  for (const [x, y] of bm.on) {
    const c = c0 + x
    const r = firstRow + y
    if (c >= 0 && c < cols && r >= 0 && r < rows && !quietMask[r * cols + c]) lit.push(r * cols + c)
  }
  return {
    pDev, pitch, cols, rows, ox, oy, lit, quiet: quietMask, lines: best.lines,
    word: { x: ox + c0 * pitch, y: oy + firstRow * pitch, w: bm.w * pitch, h: bm.h * pitch },
  }
}

/** When letter cell (c, r) starts flipping on in the opening wave: left to right, a hair later per row. */
export function waveDelay(c: number, r: number, c0: number, w: number): number {
  return 0.25 + clamp01((c - c0) / Math.max(1, w)) * 1.05 + (r % 13) * 0.012
}

/** Scroll progress of a step row: 0 while its top is below 85% of the screen, 1 once it reaches 50%. */
export function stepProgress(top: number, vh: number): number {
  return clamp01((vh * 0.85 - top) / (vh * 0.35))
}
// #endregion

/* ---------------------------------------------------------------------------------------------------- */

const OFF_TRACK = [37, 48, 27]
const OFF_KNOB = [86, 100, 69]
const ON_TRACK = [255, 246, 229]
const ON_KNOB = [48, 59, 37]

function mix(a: number[], b: number[], t: number) {
  return "rgb(" + a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(",") + ")"
}
const STEPS = 48
const TRACKS = Array.from({ length: STEPS + 1 }, (_, i) => mix(OFF_TRACK, ON_TRACK, i / STEPS))
const KNOBS = Array.from({ length: STEPS + 1 }, (_, i) => mix(OFF_KNOB, ON_KNOB, i / STEPS))

const reduced = () => typeof window !== "undefined" && !!window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches

/** Offset box of el inside host, ignoring transforms (the copy is still rising when the board is laid out). */
function boxIn(el: HTMLElement, host: HTMLElement): Rect {
  let x = 0
  let y = 0
  let n: HTMLElement | null = el
  while (n && n !== host) {
    x += n.offsetLeft
    y += n.offsetTop
    n = n.offsetParent as HTMLElement | null
  }
  return { x, y, w: el.offsetWidth, h: el.offsetHeight }
}

function Board({ hostRef, word, armed, onReady }: { hostRef: React.RefObject<HTMLElement | null>; word: string; armed: boolean; onReady: () => void }) {
  const canvasRef = React.useRef(null as HTMLCanvasElement | null)

  React.useEffect(() => {
    const host = hostRef.current
    const cv = canvasRef.current
    // wait for the web fonts: laying the board out around fallback type makes its quiet zones jump later
    if (!host || !cv || !armed) return
    const ctx = cv.getContext("2d")
    if (!ctx) return
    const still = reduced()
    let L: BoardLayout | null = null
    let n = 0
    let on = new Uint8Array(0)
    let from = new Float32Array(0)
    let start = new Float32Array(0)
    let lean = new Float32Array(0)
    let drawn = new Float32Array(0)
    let raf = 0
    let last = performance.now()
    let clock = 0, phase = 0
    let opened = false
    let waveAt = -1
    let visible = true
    const ptr = { x: -1e4, y: -1e4, inside: false, fine: false }
    let stroke: { mode: number; seen: Set<number>; lx: number; ly: number } | null = null

    // the field powers up in a diagonal sweep (0 to 0.55 s) before the letters flip on
    const shownAt = (i: number) => {
      if (!L || still) return -9
      const c = i % L.cols
      return waveAt + ((c + (i - c) / L.cols) / (L.cols + L.rows)) * 0.55
    }
    const pos = (i: number) => {
      const t = clock - start[i]
      const base = t <= 0 ? from[i] : from[i] + (on[i] - from[i]) * (still ? 1 : easeInOut(t / FLIP))
      return clamp01(base + lean[i] * (on[i] ? -0.42 : 0.42))
    }

    const drawCell = (i: number, p: number, a = 1) => {
      if (!L) return
      const P = L.pDev
      const dpr = P / L.pitch
      const c = i % L.cols
      const r = (i - c) / L.cols
      const x0 = Math.round((L.ox + c * L.pitch) * dpr)
      const y0 = Math.round((L.oy + r * L.pitch) * dpr)
      ctx.clearRect(x0, y0, P, P)
      drawn[i] = p + a * 2
      if (a <= 0) return
      ctx.globalAlpha = a
      const w = Math.max(5, Math.round(P * 0.76))
      const h = Math.max(3, Math.round(P * 0.44))
      const tx = x0 + Math.round((P - w) / 2)
      const ty = y0 + Math.round((P - h) / 2)
      const rad = h / 2
      const k = Math.round(p * STEPS)
      ctx.fillStyle = TRACKS[k]
      ctx.beginPath()
      ctx.moveTo(tx + rad, ty)
      ctx.lineTo(tx + w - rad, ty)
      ctx.arc(tx + w - rad, ty + rad, rad, -Math.PI / 2, Math.PI / 2)
      ctx.lineTo(tx + rad, ty + h)
      ctx.arc(tx + rad, ty + rad, rad, Math.PI / 2, Math.PI * 1.5)
      ctx.fill()
      const inset = Math.max(1, Math.round(h * 0.13))
      const kr = rad - inset
      ctx.fillStyle = KNOBS[k]
      ctx.beginPath()
      ctx.arc(tx + rad + (w - h) * p, ty + rad, kr, 0, Math.PI * 2)
      ctx.fill()
      ctx.globalAlpha = 1
    }
    const alphaOf = (i: number) => clamp01((clock - shownAt(i)) / 0.22)

    const layout = () => {
      const W = host.clientWidth
      const H = host.clientHeight
      if (!W || !H) return
      const dpr = Math.min(3, window.devicePixelRatio || 1)
      const quiet = Array.from(host.querySelectorAll("[data-quiet]")).map((el) => boxIn(el as HTMLElement, host))
      const prev = L
      const prevOn = on
      L = layoutBoard(W, H, quiet, dpr, word)
      cv.width = Math.round(W * dpr)
      cv.height = Math.round(H * dpr)
      cv.style.width = W + "px"
      cv.style.height = H + "px"
      cv.dataset.pitch = String(L.pitch)
      cv.dataset.word = [L.word.x, L.word.y, L.word.w, L.word.h].map((v) => v.toFixed(1)).join(",")
      n = L.cols * L.rows
      on = new Uint8Array(n)
      from = new Float32Array(n)
      start = new Float32Array(n)
      lean = new Float32Array(n)
      drawn = new Float32Array(n).fill(-1)
      const c0 = Math.round((L.word.x - L.ox) / L.pitch)
      const wCells = Math.round(L.word.w / L.pitch)
      if (waveAt < 0) waveAt = clock
      // relayouts during the opening wave (fonts arriving, the first resize) keep the wave's timing
      const waving = !still && clock < waveAt + 2
      for (const i of L.lit) {
        on[i] = 1
        if (waving) {
          const c = i % L.cols
          start[i] = waveAt + waveDelay(c, (i - c) / L.cols, c0, wCells)
        } else start[i] = -9
      }
      // a resize keeps the visitor's flips when the grid kept its shape
      if (prev && !waving && prev.cols === L.cols && prev.rows === L.rows && prev.pDev === L.pDev && prevOn.length === n) on.set(prevOn)
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, cv.width, cv.height)
      for (let i = 0; i < n; i++) if (!L.quiet[i]) drawCell(i, pos(i), alphaOf(i))
      if (!opened) {
        opened = true
        onReady()
      }
    }

    const cellAt = (x: number, y: number) => {
      if (!L) return -1
      const c = Math.floor((x - L.ox) / L.pitch)
      const r = Math.floor((y - L.oy) / L.pitch)
      if (c < 0 || r < 0 || c >= L.cols || r >= L.rows) return -1
      const i = r * L.cols + c
      return L.quiet[i] ? -1 : i
    }

    const flip = (i: number, to: number) => {
      if (i < 0 || on[i] === to) return
      from[i] = pos(i)
      lean[i] = 0
      on[i] = to
      start[i] = clock
    }

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      clock += dt
      if (!L || !visible) return
      const R = L.pitch * 3.4
      const moving=!still && host.dataset.paused!=="true" && clock-waveAt>1.55
      if(moving)phase+=dt
      const strength=still?0:clamp01(phase/1.2)
      const crest=(phase*.27)%1
      for (let i = 0; i < n; i++) {
        if (L.quiet[i]) continue
        let target = 0
        if (!still) {
          const c = i % L.cols
          const r = (i - c) / L.cols
          if (ptr.inside && ptr.fine && !stroke) {
            const dx = L.ox + (c + 0.5) * L.pitch - ptr.x
            const dy = L.oy + (r + 0.5) * L.pitch - ptr.y
            const d = Math.sqrt(dx * dx + dy * dy) / R
            if (d < 1) target = (1 - d) * (1 - d)
          }
          // Two travelling ribbons pass behind the individual letter switches.
          const x=c/L.cols,y=r/L.rows
          const path=.48+.25*Math.sin(x*5.4-phase*1.25)+.10*Math.sin(x*10+phase*.7)
          const gap=Math.abs(y-path)
          const echo=Math.abs(y-(.48+.32*Math.cos(x*4.3+phase*.89)))
          const pulse=Math.max(0,1-Math.abs(x-crest*1.4+.2+y*.16)/.14)
          const wave=Math.max(1-gap*18,.55-Math.abs(gap-.096)*12,.78-echo*16,0)
          const ambient=on[i]?pulse*.22:Math.max(wave*.92,pulse*.51)
          target=Math.max(target,ambient*strength)
          if (target > 0 || lean[i] > 0.001) lean[i] = damp(lean[i], target, dt, 0.075)
          else lean[i] = 0
        }
        const p = pos(i)
        const a = alphaOf(i)
        if (Math.abs(p + a * 2 - drawn[i]) > 0.004) drawCell(i, p, a)
      }
    }

    const local = (e: PointerEvent) => {
      const b = host.getBoundingClientRect()
      return { x: e.clientX - b.left, y: e.clientY - b.top }
    }
    const isCopy = (e: PointerEvent) => !!(e.target as HTMLElement).closest("a,button,[data-quiet]")
    const onMove = (e: PointerEvent) => {
      const p = local(e)
      ptr.x = p.x
      ptr.y = p.y
      ptr.inside = true
      ptr.fine = e.pointerType === "mouse" || e.pointerType === "pen"
      if (stroke) {
        // walk the segment so a fast drag never skips cells
        const steps = Math.max(1, Math.ceil(Math.hypot(p.x - stroke.lx, p.y - stroke.ly) / ((L ? L.pitch : 10) * 0.4)))
        for (let s = 1; s <= steps; s++) {
          const i = cellAt(stroke.lx + ((p.x - stroke.lx) * s) / steps, stroke.ly + ((p.y - stroke.ly) * s) / steps)
          if (i >= 0 && !stroke.seen.has(i)) {
            stroke.seen.add(i)
            flip(i, stroke.mode)
          }
        }
        stroke.lx = p.x
        stroke.ly = p.y
      }
    }
    const onDown = (e: PointerEvent) => {
      if (isCopy(e) || e.button > 0) return
      const p = local(e)
      const i = cellAt(p.x, p.y)
      if (i < 0) return
      const mode = on[i] ? 0 : 1
      if (e.pointerType === "touch") {
        // a tap flips the cell and its four neighbours; scrolling stays the page's
        if (!L) return
        const cols = L.cols
        for (const j of [i, i - 1, i + 1, i - cols, i + cols]) if (j >= 0 && j < n && Math.abs((j % cols) - (i % cols)) <= 1 && !L.quiet[j]) flip(j, mode)
        return
      }
      stroke = { mode, seen: new Set([i]), lx: p.x, ly: p.y }
      flip(i, mode)
      try {
        host.setPointerCapture(e.pointerId)
      } catch {
        /* synthetic pointers cannot be captured */
      }
      e.preventDefault()
    }
    const onUp = () => {
      stroke = null
    }
    const onLeave = () => {
      ptr.inside = false
    }

    const ro = new ResizeObserver(() => layout())
    ro.observe(host)
    // the copy's boxes change when the web fonts swap in, and the board has to make room again
    host.querySelectorAll("[data-quiet]").forEach((el) => ro.observe(el))
    const io = new IntersectionObserver((es) => {
      visible = es[0].isIntersecting
    })
    io.observe(host)
    host.addEventListener("pointermove", onMove)
    host.addEventListener("pointerdown", onDown)
    host.addEventListener("pointerup", onUp)
    host.addEventListener("pointercancel", onUp)
    host.addEventListener("pointerleave", onLeave)
    const fonts = (document as Document & { fonts?: { ready: Promise<unknown> } }).fonts
    if (fonts) fonts.ready.then(() => layout())
    layout()
    raf = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      io.disconnect()
      host.removeEventListener("pointermove", onMove)
      host.removeEventListener("pointerdown", onDown)
      host.removeEventListener("pointerup", onUp)
      host.removeEventListener("pointercancel", onUp)
      host.removeEventListener("pointerleave", onLeave)
    }
  }, [hostRef, word, armed, onReady])

  return <canvas ref={canvasRef} className="sb-board" aria-hidden="true" />
}

function XMark() {
  return <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="currentColor">
    <path fillRule="evenodd" d="M18.9 2H22l-7.55 8.63L23.33 22h-6.96l-5.45-7.13L4.68 22H1.56l7.9-9.03L.94 2h7.14L13 8.5 18.9 2ZM17.8 20h1.92L7.04 3.9H4.98L17.8 20Z"/>
  </svg>
}

const STEPS_COPY = [
  ["Onchain permits", "Planned: set usage limits and revoke agent access through a smart contract on X Layer."],
]

export default function SwitchboardFolioTemplate({
  height = "100svh",
  word = "$RALPHX",
  name = "RalphX",
  fontHref = FONT_HREF,
  className,
  style,
}: SwitchboardFolioTemplateProps) {
  const rootRef = React.useRef(null as HTMLDivElement | null)
  const heroRef = React.useRef(null as HTMLElement | null)
  const [paused,setPaused]=React.useState(false)
  const [ready, setReady] = React.useState(false)
  const [fontsOk, setFontsOk] = React.useState(!fontHref)
  // the board waits for the three faces (or 1.6 s at most), so it is laid out once, around the real type
  React.useEffect(() => {
    if (fontsOk) return
    const t = window.setTimeout(() => setFontsOk(true), 1600)
    return () => window.clearTimeout(t)
  }, [fontsOk])
  const onFonts = React.useCallback(() => {
    const f = (document as Document & { fonts?: { load: (s: string) => Promise<unknown> } }).fonts
    if (!f) return setFontsOk(true)
    Promise.all(["600 40px \"Funnel Display\"", "400 17px \"Funnel Sans\"", "400 13px \"Martian Mono\""].map((x) => f.load(x))).then(
      () => setFontsOk(true),
      () => setFontsOk(true),
    )
  }, [])
  const onReady = React.useCallback(() => setReady(true), [])

  // reveal sections as they arrive
  useIso(() => {
    const root = rootRef.current
    if (!root) return
    const els = Array.from(root.querySelectorAll("[data-sb-reveal]"))
    const io = new IntersectionObserver(
      (es) => {
        for (const e of es)
          if (e.isIntersecting) {
            e.target.classList.add("is-in")

            io.unobserve(e.target)
          }
      },
      { rootMargin: "0px 0px -12% 0px" },
    )
    els.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [])

  // the three steps unfold and switch on with scroll (damped, so a fling still reads)
  React.useEffect(() => {
    const root = rootRef.current
    if (!root) return
    const rows = Array.from(root.querySelectorAll(".sb-step")) as HTMLElement[]
    const cur = rows.map(() => 0)
    const shown = rows.map(() => 0)
    const still = reduced()
    let raf = 0
    let last = performance.now()
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick)
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const vh = window.innerHeight
      rows.forEach((row, i) => {
        const b = row.getBoundingClientRect()
        if (b.top > vh * 1.5 && cur[i] === 0) return
        const target = stepProgress(b.top, vh)
        let next = still ? target : damp(cur[i], target, dt, 0.45)
        if (Math.abs(next - target) < 0.002) next = target
        cur[i] = next
        // write only real changes; the snap above guarantees the last write is the target itself
        if (Math.abs(next - shown[i]) > 0.0005 || (next === target && shown[i] !== target)) {
          shown[i] = next
          row.style.setProperty("--p", next.toFixed(4))
        }
      })
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])

  const vars = {
    "--sb-display": DISPLAY,
    "--sb-sans": SANS,
    "--sb-mono": MONO,
    ...style,
  } as React.CSSProperties

  const social = "https://x.com/RalphXagents"

  return (
    <div ref={rootRef} className={"sb-root" + (ready ? " is-ready" : "") + (className ? " " + className : "")} style={vars}>
      <style>{CSS}</style>
      {fontHref && <link rel="stylesheet" href={fontHref} onLoad={onFonts} onError={() => setFontsOk(true)} />}

      <section data-paused={paused} ref={heroRef} className="sb-hero" style={{ minHeight: height }} id="top">
        <HeightTape paused={paused} toggle={()=>setPaused(v=>!v)}/>
        <Board hostRef={heroRef} word={word} armed={fontsOk} onReady={onReady} />
        <header className="sb-head">
          <a className="sb-logo sb-in" href="#top" data-quiet style={{ "--d": "0.1s" } as React.CSSProperties}>
            <img src="./mark.svg" alt="" width="26" height="28" />
            {name}
          </a>
          <nav className="sb-nav sb-in" aria-label="Sections" data-quiet style={{ "--d": "0.2s" } as React.CSSProperties}>
            <a href="/app/">Open app</a>
          <a href="/docs/">Docs</a>
            <a href="#process">Roadmap</a>
            <a className="rx-x" href={social} aria-label="RalphX on X"><XMark /></a>
          </nav>
        </header>
        <div className="sb-copy">
          <h1 className="sb-h1" data-quiet>
            <span className="sb-vh">{name}, </span>
            <span className="sb-line sb-in" style={{ "--d": "1.15s" } as React.CSSProperties}>
              Agent permissions.
            </span>
            <span className="sb-line sb-in" style={{ "--d": "1.5s" } as React.CSSProperties}>
              On your terms.
            </span>
          </h1>
          <div className="sb-side" data-quiet>
            <p className="sb-lede sb-in" style={{ "--d": "1.3s" } as React.CSSProperties}>
              Give an agent temporary access to live X Layer blocks. Revoke it at any time.
            </p>
            <a className="sb-cta sb-in" href="#work" style={{ "--d": "1.5s" } as React.CSSProperties}>
              Try RalphX
            </a>
          </div>
        </div>
      </section>

      <main className="sb-page">
        <Story />
        <section className="sb-work" id="work" aria-label="Products">
          <div className="rx-products"><div className="rx-row"><h2 className="sb-h2">Network pulse</h2><a className="desk-link" href="/app/">Build a wallet agent</a></div><Pulse/></div>
          <article className="sb-project" data-sb-reveal>
            <div className="sb-ptext">
              <h2 className="sb-h2">AI Block Reader</h2>
              <p className="sb-body">Give the agent temporary access, then ask for a summary of the latest X Layer block.</p>
              <p className="sb-meta sb-credit">01 / Local alpha</p>
            </div>
            <Permissions />
          </article>
          <article id="verify" className="sb-project is-flip" data-sb-reveal>
            <div className="sb-ptext">
              <h2 className="sb-h2">Signature verifier</h2>
              <p className="sb-body">Check every signature in an exported file. The record shows what happened up to the time of export.</p>
              <p className="sb-meta sb-credit">02 / Local verification</p>
            </div>
            <Verify />
          </article>
        </section>

        <Explore />
        <section className="sb-process" id="process" aria-labelledby="sb-process-h">
          <h2 className="sb-h2 sb-process-h" id="sb-process-h" data-sb-reveal>
            Roadmap
          </h2>
          <ol className="sb-steps">
            {STEPS_COPY.map(([t, d], i) => (
              <li className="sb-step" key={t} style={{ "--p": 0 } as React.CSSProperties}>
                <span className="sb-sw" aria-hidden="true">
                  <span className="sb-sw-knob" />
                </span>
                <span className="sb-num sb-meta">{String(i + 1).padStart(2, "0")}</span>
                <h3 className="sb-step-t">{t}</h3>
                <p className="sb-step-d sb-body">{d}</p>
              </li>
            ))}
          </ol>
        </section>

        <FAQ />
        <section className="sb-contact" id="contact" aria-labelledby="sb-contact-h">
          <h2 className="sb-h2" id="sb-contact-h" data-sb-reveal>
            Follow RalphX on X
          </h2>
          <a className="sb-mail" href={social} data-sb-reveal>
            @RalphXagents
          </a>
          <a className="rx-git" href="https://github.com/ralphxagents">GitHub</a>
          <div className="sb-row" data-sb-reveal aria-hidden="true">
            {Array.from({ length: 24 }, (_, i) => (
              <span className="sb-sw sb-sw-s" key={i} style={{ "--i": i } as React.CSSProperties}>
                <span className="sb-sw-knob" />
              </span>
            ))}
          </div>
        </section>
        <div className="rx-end" aria-hidden="true" data-sb-reveal>{Array.from('RalphX',(letter,i)=><span key={i} style={{transitionDelay:i*70+'ms'}}>{letter}</span>)}</div>
      </main>

      <footer className="sb-foot">
        <span className="sb-meta">© 2026 {name}</span>
        <nav className="sb-foot-nav sb-meta" aria-label="Footer">
          <a href="#work">Try it</a>
          <a href="/docs/">Docs</a>
          <a href="#process">Roadmap</a>
          <a className="rx-x-foot" href={social}><XMark />@RalphXagents</a>
          <a href="#top">Back to top</a>
        </nav>
      </footer>
    </div>
  )
}

/* Four type sizes on the whole page: 13 (mono meta), 17 (body), the heading size and the closing address. */
const CSS =
  ".sb-root{--sb-cobalt:#303b25;--sb-ink:#1c2615;--sb-paper:#f5f2e9;--sb-white:#fff6e5;--sb-soft:#4b5540;--sb-line:rgba(13,16,48,.14);--sb-g:clamp(16px,3.4vw,52px);--sb-f1:13px;--sb-f2:17px;--sb-f3:clamp(28px,3.5vw,52px);--sb-f4:clamp(30px,8.2vw,132px);--sb-ease:cubic-bezier(.22,1,.36,1);box-sizing:border-box;width:100%;position:relative;background:var(--sb-paper);color:var(--sb-ink);font-family:var(--sb-sans);font-size:var(--sb-f2);line-height:1.5;-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility}" +
  ".sb-root *,.sb-root *::before,.sb-root *::after{box-sizing:border-box}" +
  ".sb-root :where(a,button){color:inherit;font:inherit;text-decoration:none;background:none;border:0;padding:0;margin:0;cursor:pointer}" +
  ".sb-root :where(h1,h2,h3,p,ol,li){margin:0;padding:0;font:inherit;list-style:none}" +
  ".sb-vh{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}" +
  ".sb-meta{font-family:var(--sb-mono);font-size:var(--sb-f1);line-height:1.5;letter-spacing:0;font-variant-numeric:tabular-nums}" +
  ".sb-body{font-size:var(--sb-f2);color:var(--sb-soft);max-width:38ch;text-wrap:pretty}" +
  ".sb-h2{font-family:var(--sb-display);font-weight:600;font-size:var(--sb-f3);line-height:1.04;letter-spacing:-.02em;text-wrap:balance}" +
  /* hero */
  ".sb-hero{position:relative;display:grid;grid-template-rows:auto 1fr auto;padding:clamp(14px,2.2vw,28px) var(--sb-g) 78px;background:var(--sb-cobalt);color:var(--sb-white);overflow:hidden;cursor:crosshair;touch-action:pan-y;user-select:none;-webkit-user-select:none}" +
  ".sb-board{position:absolute;left:0;top:0;display:block;max-width:none;pointer-events:none}" +
  ".sb-head{position:relative;display:flex;align-items:center;justify-content:space-between;gap:16px}" +
  ".sb-logo{display:inline-flex;align-items:center;gap:10px;font-family:var(--sb-display);font-weight:600;font-size:var(--sb-f2);line-height:1;padding:8px 0;cursor:pointer}" +
  ".sb-mark{position:relative;width:30px;height:18px;border-radius:9px;background:var(--sb-white);flex:none}" +
  ".sb-mark::after{content:\"\";position:absolute;right:3px;top:3px;width:12px;height:12px;border-radius:50%;background:var(--sb-cobalt)}" +
  ".sb-nav a.rx-x{display:inline-grid;place-items:center;width:42px;height:42px;padding:0;border:1px solid currentColor;border-radius:50%;background:none;transition:color .2s,background-color .2s}.sb-nav a.rx-x:is(:hover,:focus-visible){background:#fff6e5;color:#28331f}.sb-foot-nav .rx-x-foot{display:inline-flex;align-items:center;gap:8px}.rx-x-foot svg{width:14px;height:14px}@media(max-width:370px){.sb-root .sb-nav{gap:6px;font-size:10px}.sb-root .sb-logo{font-size:16px}.sb-nav a.rx-x{width:36px;height:36px}}" +
  ".sb-nav{display:flex;align-items:center;gap:clamp(14px,2.2vw,32px);font-family:var(--sb-mono);font-size:var(--sb-f1);cursor:default}" +
  ".sb-nav a{padding:8px 0;cursor:pointer;background:linear-gradient(currentColor,currentColor) left calc(100% - 4px)/0 1px no-repeat;transition:background-size .35s var(--sb-ease)}" +
  ".sb-copy{grid-row:3;position:relative;display:flex;justify-content:space-between;align-items:flex-end;gap:24px clamp(24px,5vw,96px);cursor:default}" +
  ".sb-h1{flex:0 0 auto;font-family:var(--sb-display);font-weight:600;font-size:var(--sb-f3);line-height:1.04;letter-spacing:-.02em}" +
  ".sb-line{display:block;white-space:nowrap}" +
  ".sb-side{flex:0 1 31ch;min-width:22ch;display:grid;justify-items:start;gap:20px}" +
  ".sb-lede{font-size:var(--sb-f2);line-height:1.45;color:var(--sb-white);text-wrap:pretty}" +
  ".sb-cta{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:0 24px;border-radius:999px;background:var(--sb-white);color:var(--sb-ink);font-weight:500;font-size:var(--sb-f2);transition:transform .3s var(--sb-ease),background-color .3s}" +
  ".sb-cta:active{transform:scale(.97)}" +
  ".sb-root :where(a,button):focus-visible{outline:2px solid currentColor;outline-offset:4px;border-radius:6px}" +
  /* hero arrival: copy rises after the board has spelled the name */
  ".sb-in{opacity:0;translate:0 16px;transition:opacity .9s var(--sb-ease),translate .9s var(--sb-ease);transition-delay:var(--d,0s)}" +
  ".sb-root.is-ready .sb-in{opacity:1;translate:0 0}" +
  /* 21st's preview frame covers the top-left corner: on short, narrow-ish frames the logo joins the nav at the right */
  "@media (max-height:520px) and (min-width:560px){.sb-head{justify-content:flex-end;gap:clamp(18px,3vw,40px)}}" +
  "@media (max-width:420px){.sb-nav{gap:12px}}" +
  "@media (max-width:599px){.sb-copy{flex-direction:column;align-items:flex-start}.sb-side{flex:none;width:100%;min-width:0}.sb-line{white-space:normal}}" +
  /* page */
  ".sb-page{padding:0 var(--sb-g)}" +
  ".sb-work{display:grid;gap:clamp(64px,9vw,140px);padding:clamp(72px,10vw,160px) 0}" +
  ".sb-project{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,7fr);align-items:center;gap:clamp(28px,5vw,96px)}" +
  ".sb-project.is-flip .sb-ptext{order:2}" +
  ".sb-ptext{display:grid;gap:16px;justify-items:start}" +
  ".sb-credit{color:var(--sb-cobalt);padding-top:12px;border-top:1px solid var(--sb-line);min-width:min(100%,24ch)}" +
  ".sb-spec{position:relative;display:grid;place-items:center;aspect-ratio:7/5;border-radius:clamp(18px,2vw,28px);background-color:var(--sb-cobalt);background-image:radial-gradient(circle,rgba(122,139,246,.42) 0 3px,transparent 3.6px);background-size:27px 27px;background-position:center;padding:clamp(20px,4vw,56px);overflow:hidden}" +
  ".sb-root [data-sb-reveal]{opacity:0;translate:0 24px;transition:opacity 1s var(--sb-ease),translate 1s var(--sb-ease)}" +
  ".sb-root [data-sb-reveal].is-in{opacity:1;translate:0 0}" +
  ".sb-project .sb-spec{opacity:0;translate:0 32px;transition:opacity 1s var(--sb-ease) .18s,translate 1s var(--sb-ease) .18s}" +
  ".sb-project.is-in .sb-spec{opacity:1;translate:0 0}" +
  /* steps: each row unfolds and its switch turns on as it reaches the middle of the screen */
  ".sb-process{padding:clamp(24px,4vw,64px) 0 0;border-top:1px solid var(--sb-line)}" +
  ".sb-process-h{padding:clamp(40px,6vw,96px) 0 clamp(28px,4vw,56px)}" +
  ".sb-steps{display:grid}" +
  ".sb-step{display:grid;grid-template-columns:auto 4.5ch minmax(0,1fr) minmax(0,1fr);align-items:start;gap:8px clamp(16px,3vw,48px);padding:clamp(22px,3vw,36px) 0;border-bottom:1px solid var(--sb-line)}" +
  ".sb-sw{position:relative;display:block;width:52px;height:30px;border-radius:15px;background:color-mix(in srgb,var(--sb-cobalt) calc(var(--p,0)*100%),rgba(13,16,48,.12));margin-top:4px}" +
  ".sb-sw-knob{position:absolute;left:4px;top:4px;width:22px;height:22px;border-radius:50%;background:var(--sb-white);box-shadow:0 1px 3px rgba(6,10,60,.3);translate:calc(var(--p,0)*22px) 0}" +
  ".sb-num{padding-top:8px;color:var(--sb-cobalt)}" +
  ".sb-step-t{font-family:var(--sb-display);font-weight:600;font-size:var(--sb-f3);line-height:1.04;letter-spacing:-.02em;opacity:calc(.28 + var(--p,0)*.72)}" +
  ".sb-step-d{padding-top:6px;clip-path:inset(0 0 calc((1 - var(--p,0))*100%) 0);opacity:min(1,calc(var(--p,0)*4))}" +
  "@media (max-width:719px){.sb-project,.sb-project.is-flip{grid-template-columns:minmax(0,1fr)}.sb-project.is-flip .sb-ptext{order:0}.sb-step{grid-template-columns:auto minmax(0,1fr)}.sb-num{display:none}.sb-step-d{grid-column:2}.sb-sw-s:nth-child(n+10){display:none}}" +
  /* contact */
  ".sb-contact{display:grid;justify-items:start;gap:clamp(20px,3vw,40px);padding:clamp(64px,8vw,128px) 0 clamp(56px,7vw,112px)}" +
  ".sb-root .sb-mail{font-family:var(--sb-display);font-weight:600;font-size:var(--sb-f4);line-height:1;letter-spacing:-.035em;white-space:nowrap;color:var(--sb-cobalt);padding-bottom:.06em;background:linear-gradient(currentColor,currentColor) left bottom/0 3px no-repeat;transition:background-size .5s var(--sb-ease),opacity 1s var(--sb-ease),translate 1s var(--sb-ease)}" +
  ".sb-row{display:flex;gap:8px}" +
  ".sb-sw-s{width:30px;height:18px;border-radius:9px;margin:0}" +
  ".sb-sw-s .sb-sw-knob{left:3px;top:3px;width:12px;height:12px;translate:0 0;transition:translate .34s var(--sb-ease) calc(var(--i)*45ms + .2s)}" +
  ".sb-sw-s{background:rgba(13,16,48,.12);transition:background-color .34s var(--sb-ease) calc(var(--i)*45ms + .2s)}" +
  ".sb-row.is-in .sb-sw-s{background:var(--sb-cobalt)}" +
  ".sb-row.is-in .sb-sw-s .sb-sw-knob{translate:12px 0}" +
  ".sb-foot{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px 32px;padding:24px var(--sb-g) 32px;border-top:1px solid var(--sb-line);color:var(--sb-soft)}" +
  ".sb-foot-nav{display:flex;flex-wrap:wrap;gap:8px 24px}" +
  ".sb-foot-nav a{padding:6px 0}" +
  "@media (hover:hover) and (pointer:fine){.sb-nav a:hover,.sb-foot-nav a:hover{background-size:100% 1px}.sb-cta:hover{background:#fff}.sb-mail:hover{background-size:100% 3px}.sb-foot-nav a:hover{color:var(--sb-ink)}}" +
  ":where(.dark) .sb-root{--sb-paper:#0b0e24;--sb-ink:#f5f2e9;--sb-soft:#a6abcc;--sb-line:rgba(238,240,246,.14)}" +
  ":where(.dark) .sb-root .sb-mail,:where(.dark) .sb-root .sb-num,:where(.dark) .sb-root .sb-credit{color:#8d9bff}" +
  ":where(.dark) .sb-root .sb-receipt{--sb-ink:#1c2615;--sb-soft:#4b5540;--sb-line:rgba(13,16,48,.14)}" +
  ":where(.dark) .sb-root .sb-cta{color:#1c2615}" +
  "@media (prefers-reduced-motion:reduce){.sb-in,.sb-root [data-sb-reveal],.sb-project .sb-spec,.sb-tick,.sb-paybtn,.sb-pay-l,.sb-sw-s,.sb-sw-s .sb-sw-knob,.sb-root .sb-mail{transition:none!important}.sb-pay-spin{animation:none}}"
