/**
 * The shareable chart: results/chart.png (1600×1000) and results/chart.html,
 * drawn from results/summary.json by headless Chrome.
 *
 *   bun bench/chart.ts [results/summary.json]
 *
 * Chrome: the CHROME env var, else the usual install paths. A temporary
 * profile is used and deleted.
 *
 * Every row is its own comparison, scaled to Blender = full track (the units
 * differ, so there is no shared axis). Forma's bar is 1/ratio of Blender's.
 */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { ROOT } from './util'

interface Stat {
  min: number
  max: number
  avg: number
  median: number
}
interface Summary {
  meta: { cpu: string; threads: number; forma: string; blender: string; rounds: number; warm: number }
  install: { formaMB: number; bunMB: number; blenderMB: number }
  tokens: { forma: { tokens: number }; blender: { tokens: number }; blenderLib: { tokens: number } }
  metrics: Record<string, { forma: Stat; blender: Stat }>
  pieces: Record<string, { forma: { warmMs: Stat; glbKB: number }; blender: { warmMs: Stat; glbKB: number } }>
}

const jsonPath = path.resolve(ROOT, process.argv[2] ?? 'results/summary.json')
const s = JSON.parse(readFileSync(jsonPath, 'utf8')) as Summary
const REPO_URL = 'github.com/YashM20/benchmarks'

const W = 1600
const H = 1000
const esc = (x: string) => x.replace(/&/g, '&amp;').replace(/</g, '&lt;')
const num = (x: number) => (x >= 100 ? Math.round(x).toLocaleString('en-US') : x >= 10 ? Math.round(x).toString() : x.toFixed(1))
const ratioOf = (b: number, a: number) => b / a
const times = (r: number) => (r >= 10 ? `${Math.round(r)}×` : `${r.toFixed(1)}×`)
const m = s.metrics
const cpu = s.meta.cpu.replace(/\(R\)|\(TM\)|CPU/g, '').replace(/\s+/g, ' ').replace(/ @.*/, '').replace(/^Intel Core/, 'Intel').trim()

// Per-piece range and two examples (the biggest and the smallest piece win).
const pieceRatios = Object.entries(s.pieces).map(([id, p]) => ({ id, f: p.forma.warmMs.avg, b: p.blender.warmMs.avg, r: p.blender.warmMs.avg / p.forma.warmMs.avg }))
const rMin = Math.min(...pieceRatios.map((p) => p.r))
const rMax = Math.max(...pieceRatios.map((p) => p.r))
const pretty = (id: string) => id.replace(/_3seat|_3door/, '').replace(/_/g, ' ').replace(/^tv /, 'TV ')
const sofa = pieceRatios.find((p) => p.id === 'sofa_3seat')!
const tv = pieceRatios.find((p) => p.id === 'tv_unit')!
const glbRatio =
  Object.values(s.pieces).reduce((a, p) => a + p.forma.glbKB, 0) / Object.values(s.pieces).reduce((a, p) => a + p.blender.glbKB, 0)

/** A bar pair: Forma (scaled 1/ratio of the track) above Blender (full track). */
interface Pair {
  title: string
  note: string
  forma: number
  blender: number
  formaText: string
  formaRange?: string
  blenderText: string
  blenderRange?: string
  /** Forma stacked: [first segment share of Forma's value, its label] */
  formaSplit?: [number, string]
  /** Blender stacked: [solid share of Blender's value, solid label, rest label] */
  blenderSplit?: [number, string, string]
  pillNote?: string
}
const timed = (key: string, title: string, note: string, unit = 'ms', range = true): Pair => ({
  title,
  note,
  forma: m[key].forma.avg,
  blender: m[key].blender.avg,
  formaText: `${num(m[key].forma.avg)} ${unit}`,
  blenderText: `${num(m[key].blender.avg)} ${unit}`,
  formaRange: range ? `${num(m[key].forma.min)}–${num(m[key].forma.max)}` : undefined,
  blenderRange: range ? `${num(m[key].blender.min)}–${num(m[key].blender.max)}` : undefined,
})
const formaInstall = s.install.formaMB + s.install.bunMB
const blenderTokens = s.tokens.blender.tokens + s.tokens.blenderLib.tokens

const speed: Pair[] = [
  timed('coldLibraryMs', 'New process per piece', 'CLI / agent calls'),
  timed('emptyMs', 'Empty process start', 'no work'),
  timed('sessionCpuMs', 'CPU time', `full set ×${s.meta.warm}`, 'ms', false),
]
const footprint: Pair[] = [
  timed('sessionPeakMB', 'Peak memory', 'warm session', 'MB'),
  {
    title: 'Install size',
    note: 'on disk',
    forma: formaInstall,
    blender: s.install.blenderMB,
    formaText: `${num(formaInstall)} MB`,
    formaRange: `${num(s.install.formaMB)} Forma + ${num(s.install.bunMB)} Bun`,
    blenderText: `${num(s.install.blenderMB)} MB`,
    formaSplit: [s.install.formaMB / formaInstall, 'Forma'],
  },
  {
    title: 'Source code',
    note: '≈tokens, 10 pieces',
    forma: s.tokens.forma.tokens,
    blender: blenderTokens,
    formaText: num(s.tokens.forma.tokens),
    blenderText: num(blenderTokens),
    blenderSplit: [s.tokens.blender.tokens / blenderTokens, `${num(s.tokens.blender.tokens)} pieces`, `+${num(s.tokens.blenderLib.tokens)} helper lib`],
    pillNote: `${times(ratioOf(s.tokens.blender.tokens, s.tokens.forma.tokens))} without it`,
  },
]

const pill = (r: number) => `<span class="pill ${r >= 10 ? 'major' : ''}">${times(r)}</span>`
const range = (x?: string) => (x ? `<span class="range">${esc(x)}</span>` : '')

function bars(p: Pair, track: number, h: number): string {
  const fw = Math.max(4, (p.forma / p.blender) * track)
  const formaBar = p.formaSplit
    ? `<div class="bar" style="width:${fw}px"><i class="forma" style="width:${Math.max(3, p.formaSplit[0] * fw)}px"></i><i class="bun" style="flex:1"></i></div>`
    : `<div class="bar forma" style="width:${fw}px"></div>`
  const blenderBar = p.blenderSplit
    ? `<div class="bar" style="width:${track}px"><i class="blender in" style="width:${p.blenderSplit[0] * track}px">${esc(p.blenderSplit[1])}</i><i class="lib in" style="flex:1">${esc(p.blenderSplit[2])}</i></div>`
    : `<div class="bar blender" style="width:${track}px"></div>`
  return `<div class="pair" style="--h:${h}px">
    <div class="line">${formaBar}<span class="val f">${esc(p.formaText)}</span>${range(p.formaRange)}</div>
    <div class="line">${blenderBar}<span class="val b">${esc(p.blenderText)}</span>${range(p.blenderRange)}</div>
  </div>`
}

const row = (p: Pair) => `<div class="row">
  <div class="rowhead"><div><span class="title">${esc(p.title)}</span><span class="note">${esc(p.note)}</span></div>
    <div class="pills">${p.pillNote ? `<span class="pillnote">${esc(p.pillNote)}</span>` : ''}${pill(p.blender / p.forma)}</div></div>
  ${bars(p, 420, 24)}
</div>`

const card = (kicker: string, rows: Pair[]) => `<section class="card detail"><div class="kicker">${esc(kicker)}</div>${rows.map(row).join('<div class="rule"></div>')}</section>`

const warm = m.warmLibraryMs
const hero = ratioOf(warm.blender.avg, warm.forma.avg)
const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Forma vs Blender</title>
<style>
  :root { color-scheme: light; }
  * { box-sizing: border-box; }
  html, body { margin: 0; }
  body { width: ${W}px; height: ${H}px; background: #F6F6F4; color: #09090B;
    font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif; }
  .page { padding: 40px 56px 32px; height: 100%; display: flex; flex-direction: column; gap: 20px; }
  .num, .val, .range, .pill, .hero-ratio { font-variant-numeric: tabular-nums; }
  header { display: flex; justify-content: space-between; align-items: flex-start; gap: 24px; }
  h1 { font-size: 42px; font-weight: 700; letter-spacing: -0.025em; line-height: 1.12; margin: 0; }
  .sub { font-size: 18px; color: #52525B; margin-top: 10px; }
  .legend { display: flex; flex-direction: column; gap: 8px; font-size: 16px; font-weight: 600; color: #18181B; padding-top: 6px; white-space: nowrap; }
  .legend span { display: flex; align-items: center; gap: 10px; }
  .legend i { width: 14px; height: 14px; border-radius: 3px; display: inline-block; }
  .card { background: #FFFFFF; border: 1px solid #E4E4E7; border-radius: 14px; }
  .kicker { font-size: 13px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #71717A; }
  .hero { display: flex; align-items: center; padding: 26px 32px; }
  .hero .left { width: 330px; flex: none; }
  .hero-ratio { font-size: 76px; font-weight: 800; letter-spacing: -0.03em; line-height: 1; color: #1D4ED8; margin: 10px 0 8px; }
  .hero-ratio small { font-size: 28px; font-weight: 600; letter-spacing: 0; color: #09090B; margin-left: 6px; }
  .hero .per { font-size: 17px; color: #52525B; }
  .hero .divider { width: 1px; align-self: stretch; background: #E4E4E7; margin: 0 32px; }
  .hero .right { flex: 1; }
  .hero .pair { --h: 30px; }
  .hero .val { font-size: 24px; }
  .hero .range { font-size: 16px; }
  .hero .examples { font-size: 16px; color: #52525B; margin-top: 14px; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; flex: 1; }
  .detail { padding: 22px 28px; display: flex; flex-direction: column; }
  .detail .kicker { margin-bottom: 14px; }
  .row { flex: 1; display: flex; flex-direction: column; justify-content: center; }
  .rule { height: 1px; background: #F1F1F3; margin: 10px 0; }
  .rowhead { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
  .title { font-size: 19px; font-weight: 600; }
  .note { font-size: 15px; color: #71717A; margin-left: 10px; }
  .pills { display: flex; align-items: center; gap: 10px; }
  .pill { font-size: 17px; font-weight: 700; padding: 3px 12px; border-radius: 999px; background: #F4F4F5; border: 1px solid #E4E4E7; color: #3F3F46; }
  .pill.major { background: #EFF6FF; border-color: #BFDBFE; color: #1D4ED8; }
  .pillnote { font-size: 14px; color: #71717A; }
  .pair { display: flex; flex-direction: column; gap: 7px; }
  .line { display: flex; align-items: center; height: var(--h); }
  .bar { height: 100%; border-radius: 4px; display: flex; overflow: hidden; flex: none; }
  .bar i { height: 100%; display: flex; align-items: center; font-style: normal; }
  .forma { background: #1D4ED8; }
  .bun { background: #93C5FD; }
  .blender { background: #D4D4D8; }
  .lib { background: repeating-linear-gradient(45deg, #F4F4F5 0 4px, #D4D4D8 4px 5px); box-shadow: inset 0 0 0 1px #A1A1AA; border-radius: 0 4px 4px 0; }
  .in { font-size: 13px; font-weight: 600; color: #18181B; padding-left: 8px; white-space: nowrap; }
  .lib.in { color: #3F3F46; }
  .val { font-size: 17px; font-weight: 700; margin-left: 12px; white-space: nowrap; }
  .val.f { color: #1D4ED8; }
  .val.b { color: #3F3F46; font-weight: 600; }
  .range { font-size: 15px; color: #71717A; margin-left: 8px; white-space: nowrap; }
  footer { display: flex; justify-content: space-between; font-size: 15px; color: #52525B; }
  footer b { color: #09090B; font-weight: 600; }
</style></head>
<body><div class="page">
  <header>
    <div>
      <h1>Forma vs Blender, on my device</h1>
      <div class="sub">A 2015 laptop (${esc(cpu)}, ${s.meta.threads} threads, no GPU) · same 10 scripted furniture pieces → watertight GLB · mean of ${s.meta.rounds} rounds</div>
    </div>
    <div class="legend"><span><i class="forma"></i>Forma ${esc(s.meta.forma)} (WASM)</span><span><i class="blender"></i>Blender ${esc(s.meta.blender)} (headless)</span></div>
  </header>
  <section class="card hero">
    <div class="left">
      <div class="kicker">Warm session · all 10 pieces → GLB</div>
      <div class="hero-ratio">${times(hero)}<small>faster here</small></div>
      <div class="per">Per piece: ${Math.round(rMin)}–${Math.round(rMax)}×</div>
    </div>
    <div class="divider"></div>
    <div class="right">
      ${bars({ title: '', note: '', forma: warm.forma.avg, blender: warm.blender.avg, formaText: `${num(warm.forma.avg)} ms`, blenderText: `${num(warm.blender.avg)} ms`, formaRange: `${num(warm.forma.min)}–${num(warm.forma.max)} ms`, blenderRange: `${num(warm.blender.min)}–${num(warm.blender.max)} ms` }, 700, 30)}
      <div class="examples">e.g. ${pretty(sofa.id)} ${num(sofa.f)} vs ${num(sofa.b)} ms (${times(sofa.r)}) · ${pretty(tv.id)} ${num(tv.f)} vs ${num(tv.b)} ms (${times(tv.r)})</div>
    </div>
  </section>
  <div class="grid">
    ${card('Speed & startup', speed)}
    ${card('Memory, disk & code', footprint)}
  </div>
  <footer>
    <span>Personal benchmark on a small, simple test set, not Forma's official numbers. Forma's GLBs are ~${glbRatio.toFixed(1)}× larger. Min–max in grey.</span>
    <b>${REPO_URL}</b>
  </footer>
</div></body></html>
`

const htmlPath = path.join(path.dirname(jsonPath), 'chart.html')
const pngPath = path.join(path.dirname(jsonPath), 'chart.png')
writeFileSync(htmlPath, html)
const chrome =
  process.env.CHROME ??
  [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ].find(existsSync)
if (!chrome) {
  console.log(`wrote ${htmlPath} (no Chrome found for the PNG; set CHROME)`)
} else {
  const profile = mkdtempSync(path.join(os.tmpdir(), 'fvb-chart-'))
  const res = spawnSync(
    chrome,
    ['--headless=new', '--disable-gpu', '--hide-scrollbars', `--user-data-dir=${profile}`, `--window-size=${W},${H}`, `--screenshot=${pngPath}`, 'file:///' + htmlPath.replace(/\\/g, '/')],
    { encoding: 'utf8', timeout: 60000 },
  )
  rmSync(profile, { recursive: true, force: true })
  if (res.status !== 0 || !existsSync(pngPath)) throw new Error(`chrome failed: ${res.stderr}`)
  console.log(`wrote ${htmlPath} and ${pngPath}`)
}
