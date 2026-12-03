/**
 * Blender vs Forma: the same 10 furniture pieces built by script in each
 * (models/blender/<id>.py with lib.py, models/forma/<id>.forma),
 * exported to GLB and checked closed and manifold.
 *
 *   bun bench/run.ts [--rounds 5] [--cold 3] [--warm 5]
 *       [--blender <path to blender>] [--out results] [--idle 0.25] [--force]
 *
 * Blender: --blender, else the BLENDER env var, else `blender` on the PATH.
 *
 * Rounds run one after another; before each the script waits until the CPU
 * is idle (under --idle busy over 3 s, checked every 30 s, up to 60 min).
 * Each round, interleaved and alternating which tool goes first:
 * - empty process: `bun -e 0` against `blender -b --factory-startup` with no work;
 * - cold: a new process per piece (one unrecorded warm-up first, so the disk
 *   cache is warm for both), wall time, the process's own CPU time and peak
 *   working set;
 * - warm: one process builds all pieces --warm times; the first run is a
 *   warm-up, the rest give per-piece medians (build + check + export).
 * Each round is saved (<out>/rounds/round-<k>.json) and a finished round is
 * not run again, so an interrupted run resumes (delete the folder to start
 * over). The summary (min, max, average, median across rounds) goes to
 * <out>/summary.json and <out>/tables.md.
 */
import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { BLENDER_SRC, FORMA_SRC, ROOT, formaIds } from './util'

const here = path.dirname(fileURLToPath(import.meta.url))
const repo = ROOT
const args = process.argv.slice(2)
const opt = (name: string, def: string) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : def)
const ROUNDS = Number(opt('rounds', '5'))
const COLD = Number(opt('cold', '3'))
const WARM = Number(opt('warm', '5'))
const IDLE = Number(opt('idle', '0.25'))
/** The Blender executable: --blender, $BLENDER, or `blender` found on the PATH. */
function findBlender(): string {
  const given = opt('blender', process.env.BLENDER ?? '')
  if (given) return given
  const r = spawnSync(process.platform === 'win32' ? 'where' : 'which', ['blender'], { encoding: 'utf8' })
  return r.status === 0 ? r.stdout.split(/\r?\n/)[0].trim() : 'blender'
}
const BLENDER = findBlender()
const OUT = path.resolve(repo, opt('out', 'results'))
const ROUND_DIR = path.join(OUT, 'rounds')
const SCRATCH = path.join(os.tmpdir(), `bvf-${process.pid}`)
const ids = formaIds()

type Tool = 'forma' | 'blender'
const TOOLS: Tool[] = ['forma', 'blender']

interface Row {
  id: string
  run: number
  buildMs: number
  checkMs: number
  exportMs: number
  nonManifold: number
  boundary: number
  tris: number
  glbBytes: number
}
interface Report {
  tool: Tool
  version: string
  rows: Row[]
  importMs: number
  cpuMs: number
  peakMB: number
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b)
  const m = s.length >> 1
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0)
const r1 = (x: number) => Math.round(x * 10) / 10

async function cpuBusy(ms = 3000): Promise<number> {
  const snap = () =>
    os.cpus().reduce((a, c) => ({ idle: a.idle + c.times.idle, total: a.total + Object.values(c.times).reduce((s, v) => s + v, 0) }), { idle: 0, total: 0 })
  const a = snap()
  await new Promise((r) => setTimeout(r, ms))
  const b = snap()
  return 1 - (b.idle - a.idle) / Math.max(1, b.total - a.total)
}

async function waitIdle(): Promise<number> {
  const until = Date.now() + 60 * 60_000
  for (;;) {
    const busy = await cpuBusy()
    if (busy < IDLE || args.includes('--force')) return busy
    if (Date.now() > until) throw new Error(`CPU never under ${IDLE * 100} % busy in 60 min (last ${Math.round(busy * 100)} %)`)
    console.log(`  CPU ${Math.round(busy * 100)} % busy, waiting`)
    await new Promise((r) => setTimeout(r, 30_000))
  }
}

/** Runs one tool's runner; returns its report and the wall time of the whole process. */
function run(tool: Tool, pieces: string[], runs: number): { wallMs: number; report: Report } {
  const report = path.join(SCRATCH, `${tool}.json`)
  const common = ['--ids', pieces.join(','), '--runs', String(runs), '--out', path.join(SCRATCH, tool), '--report', report]
  const [cmd, argv] =
    tool === 'forma'
      ? ['bun', [path.join(here, 'forma-runner.ts'), ...common]]
      : [BLENDER, ['-b', '--factory-startup', '-noaudio', '--python', path.join(here, 'blender-runner.py'), '--', ...common]]
  const t0 = performance.now()
  const r = spawnSync(cmd, argv, { cwd: repo, stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 * 2 ** 20 })
  const wallMs = performance.now() - t0
  if (r.status !== 0 || !existsSync(report)) throw new Error(`${tool} failed (exit ${r.status}):\n${String(r.stderr).slice(-2000)}\n${String(r.stdout).slice(-2000)}`)
  const out = { wallMs, report: JSON.parse(readFileSync(report, 'utf8')) as Report }
  if (out.report.rows.some((x) => x.nonManifold || x.boundary)) throw new Error(`${tool}: a piece is not closed and manifold`)
  return out
}

function empty(tool: Tool): number {
  const [cmd, argv] = tool === 'forma' ? ['bun', ['-e', '0']] : [BLENDER, ['-b', '--factory-startup', '-noaudio', '--python-expr', 'pass']]
  const t0 = performance.now()
  const r = spawnSync(cmd, argv, { stdio: 'ignore' })
  if (r.status !== 0) throw new Error(`${tool} empty process: exit ${r.status}`)
  return performance.now() - t0
}

interface PieceRound {
  coldWallMs: number
  coldCpuMs: number
  coldPeakMB: number
  warmMs: number
  buildMs: number
  exportMs: number
  tris: number
  glbKB: number
}
interface ToolRound {
  version: string
  emptyMs: number
  pieces: Record<string, PieceRound>
  coldLibraryMs: number
  warmLibraryMs: number
  sessionWallMs: number
  sessionCpuMs: number
  sessionPeakMB: number
}
interface Round {
  round: number
  at: string
  busyBefore: number
  busyAfter: number
  tools: Record<Tool, ToolRound>
}

async function oneRound(k: number): Promise<Round> {
  const busyBefore = await waitIdle()
  console.log(`round ${k}: CPU ${Math.round(busyBefore * 100)} % busy at start`)
  mkdirSync(SCRATCH, { recursive: true })
  const order = (i: number): Tool[] => (i % 2 ? [...TOOLS].reverse() : TOOLS)

  const emptyMs: Record<Tool, number[]> = { forma: [], blender: [] }
  for (let i = 0; i < 3; i++) for (const t of order(i)) emptyMs[t].push(empty(t))

  // Cold: one warm-up each, then a new process per piece.
  for (const t of TOOLS) run(t, [ids[0]], 1)
  const cold: Record<Tool, Record<string, { wall: number[]; cpu: number[]; peak: number[] }>> = { forma: {}, blender: {} }
  for (let i = 0; i < COLD; i++)
    for (const id of ids)
      for (const t of order(i + ids.indexOf(id))) {
        const { wallMs, report } = run(t, [id], 1)
        const c = (cold[t][id] ??= { wall: [], cpu: [], peak: [] })
        c.wall.push(wallMs)
        c.cpu.push(report.cpuMs)
        c.peak.push(report.peakMB)
      }
  console.log(`  cold done`)

  // Warm: one session per tool, all pieces WARM times.
  const tools = {} as Record<Tool, ToolRound>
  for (const t of order(k)) {
    const { wallMs, report } = run(t, ids, WARM)
    const pieces: Record<string, PieceRound> = {}
    for (const id of ids) {
      const rows = report.rows.filter((x) => x.id === id && (WARM === 1 || x.run > 0))
      const c = cold[t][id]
      pieces[id] = {
        coldWallMs: median(c.wall),
        coldCpuMs: median(c.cpu),
        coldPeakMB: median(c.peak),
        warmMs: median(rows.map((x) => x.buildMs + x.checkMs + x.exportMs)),
        buildMs: median(rows.map((x) => x.buildMs)),
        exportMs: median(rows.map((x) => x.exportMs)),
        tris: rows[0].tris,
        glbKB: rows[0].glbBytes / 1024,
      }
    }
    tools[t] = {
      version: report.version,
      emptyMs: median(emptyMs[t]),
      pieces,
      coldLibraryMs: sum(ids.map((id) => pieces[id].coldWallMs)),
      warmLibraryMs: sum(ids.map((id) => pieces[id].warmMs)),
      sessionWallMs: wallMs,
      sessionCpuMs: report.cpuMs,
      sessionPeakMB: report.peakMB,
    }
  }
  console.log(`  warm done: forma ${r1(tools.forma.warmLibraryMs)} ms, blender ${r1(tools.blender.warmLibraryMs)} ms per library`)
  return { round: k, at: new Date().toISOString(), busyBefore, busyAfter: await cpuBusy(1500), tools }
}

/* ------------------------------------------------------------ summary ---- */

interface Stat {
  min: number
  max: number
  avg: number
  median: number
}
const stat = (xs: number[]): Stat => ({ min: Math.min(...xs), max: Math.max(...xs), avg: sum(xs) / xs.length, median: median(xs) })

function dirMB(p: string): number {
  let n = 0
  for (const e of readdirSync(p, { withFileTypes: true })) n += e.isDirectory() ? dirMB(path.join(p, e.name)) * 2 ** 20 : statSync(path.join(p, e.name)).size
  return n / 2 ** 20
}

function sourceSize(file: string) {
  // Code only: drop docstrings, comment lines and blank lines, so both sides count what does the work.
  const text = readFileSync(file, 'utf8').replace(/\r/g, '').replace(/"""[\s\S]*?"""/g, '')
  const code = text.split('\n').filter((l) => l.trim() && !l.trim().startsWith('#'))
  return { lines: code.length, tokens: Math.round(code.join('\n').length / 4) }
}

function summary(rounds: Round[]) {
  const per = (t: Tool, f: (r: ToolRound) => number) => stat(rounds.map((r) => f(r.tools[t])))
  const metrics = {
    warmLibraryMs: 'Whole library, warm session (build + check + GLB), ms',
    coldLibraryMs: 'Whole library, a new process per piece (wall), ms',
    emptyMs: 'Empty process start (no work), ms',
    sessionCpuMs: `CPU time of a session building the library ${WARM}x, ms`,
    sessionPeakMB: 'Peak memory of that session, MB',
    sessionWallMs: 'Wall time of that session, ms',
  } as const
  const formaPkg = path.dirname(createRequire(import.meta.url).resolve('forma-3d/package.json'))
  const tokens = Object.fromEntries(
    ids.map((id) => [id, { forma: sourceSize(path.join(FORMA_SRC, `${id}.forma`)), blender: sourceSize(path.join(BLENDER_SRC, `${id}.py`)) }]),
  )
  return {
    meta: {
      date: new Date().toISOString().slice(0, 10),
      cpu: os.cpus()[0].model.trim(),
      threads: os.cpus().length,
      ramGB: Math.round(os.totalmem() / 2 ** 30),
      os: `${os.type()} ${os.release()}`,
      bun: process.versions.bun,
      forma: rounds[0].tools.forma.version,
      blender: rounds[0].tools.blender.version,
      rounds: rounds.length,
      cold: COLD,
      warm: WARM,
      busyBefore: rounds.map((r) => r1(r.busyBefore * 100)),
    },
    install: { formaMB: r1(dirMB(formaPkg)), bunMB: r1(statSync(process.execPath).size / 2 ** 20), blenderMB: r1(dirMB(path.dirname(BLENDER))) },
    tokens: {
      perPiece: tokens,
      forma: { lines: sum(ids.map((id) => tokens[id].forma.lines)), tokens: sum(ids.map((id) => tokens[id].forma.tokens)) },
      blender: { lines: sum(ids.map((id) => tokens[id].blender.lines)), tokens: sum(ids.map((id) => tokens[id].blender.tokens)) },
      blenderLib: sourceSize(path.join(BLENDER_SRC, 'lib.py')),
    },
    metrics: Object.fromEntries(
      Object.entries(metrics).map(([k, label]) => [k, { label, forma: per('forma', (t) => t[k as keyof ToolRound] as number), blender: per('blender', (t) => t[k as keyof ToolRound] as number) }]),
    ),
    pieces: Object.fromEntries(
      ids.map((id) => [
        id,
        Object.fromEntries(
          TOOLS.map((t) => [
            t,
            {
              warmMs: stat(rounds.map((r) => r.tools[t].pieces[id].warmMs)),
              coldWallMs: stat(rounds.map((r) => r.tools[t].pieces[id].coldWallMs)),
              coldCpuMs: stat(rounds.map((r) => r.tools[t].pieces[id].coldCpuMs)),
              coldPeakMB: stat(rounds.map((r) => r.tools[t].pieces[id].coldPeakMB)),
              tris: rounds[0].tools[t].pieces[id].tris,
              glbKB: r1(rounds[0].tools[t].pieces[id].glbKB),
            },
          ]),
        ),
      ]),
    ),
  }
}

type Summary = ReturnType<typeof summary>

const f = (x: number) => (x >= 100 ? Math.round(x).toLocaleString('en-US') : x >= 10 ? x.toFixed(1) : x.toFixed(2))
const ratio = (b: number, a: number) => `${b / a >= 10 ? Math.round(b / a) : (b / a).toFixed(1)}×`

function markdown(s: Summary): string {
  const m = s.meta
  const lines = [
    '# Blender vs Forma',
    '',
    `Generated by \`bun bench/run.ts\` on ${m.date}: the same 10 furniture pieces scripted in`,
    `Forma ${m.forma} (\`models/forma/*.forma\`) and Blender ${m.blender} (\`models/blender/*.py\` with \`lib.py\`, bpy + bmesh,`,
    'exact booleans like Forma\'s), each exported to GLB and checked closed and manifold (every piece passes in both).',
    '',
    `**Machine:** ${m.cpu} (${m.threads} threads), ${m.ramGB} GB RAM, ${m.os}, Bun ${m.bun}. ${m.rounds} rounds, run one after another,`,
    `each started on an idle CPU (busy at the start: ${m.busyBefore.join(', ')} %). Each round: ${m.cold} cold runs per piece`,
    `(a new process each, after a warm-up so the disk cache is warm for both), and one warm session building the library ${m.warm}×`,
    '(first pass dropped). Numbers per round are medians; the table gives min, average and max across rounds.',
    '',
    '## Headline',
    '',
    '| metric | Forma min / avg / max | Blender min / avg / max | Blender ÷ Forma (avg) |',
    '|---|---|---|---|',
    ...Object.values(s.metrics).map(
      (x) =>
        `| ${x.label} | ${f(x.forma.min)} / **${f(x.forma.avg)}** / ${f(x.forma.max)} | ${f(x.blender.min)} / **${f(x.blender.avg)}** / ${f(x.blender.max)} | ${ratio(x.blender.avg, x.forma.avg)} |`,
    ),
    `| Install size, MB | ${f(s.install.formaMB)} (+ Bun ${f(s.install.bunMB)}) | ${f(s.install.blenderMB)} | ${ratio(s.install.blenderMB, s.install.formaMB)} (${ratio(s.install.blenderMB, s.install.formaMB + s.install.bunMB)} with Bun) |`,
    `| Source for the 10 pieces, lines / ≈tokens | ${s.tokens.forma.lines} / ${s.tokens.forma.tokens} | ${s.tokens.blender.lines} / ${s.tokens.blender.tokens} (+ lib.py ${s.tokens.blenderLib.lines} / ${s.tokens.blenderLib.tokens}) | ${ratio(s.tokens.blender.tokens, s.tokens.forma.tokens)} (${ratio(s.tokens.blender.tokens + s.tokens.blenderLib.tokens, s.tokens.forma.tokens)} with lib) |`,
    '',
    '≈tokens = characters / 4 of the code lines (comments, docstrings and blank lines left out). Blender needs `lib.py` (box, cylinder, bevel,',
    'revolve, shell, tube, exact booleans, materials, GLB export) to be this short; a script written straight against bpy is longer.',
    '',
    '## Per piece (averages across rounds)',
    '',
    '| piece | Forma warm ms | Blender warm ms | × | Forma cold ms | Blender cold ms | Forma peak MB | Blender peak MB | tris F / B | GLB KB F / B | ≈tokens F / B |',
    '|---|---|---|---|---|---|---|---|---|---|---|',
    ...Object.entries(s.pieces).map(([id, p]) => {
      const t = s.tokens.perPiece[id]
      return `| ${id} | ${f(p.forma.warmMs.avg)} | ${f(p.blender.warmMs.avg)} | ${ratio(p.blender.warmMs.avg, p.forma.warmMs.avg)} | ${f(p.forma.coldWallMs.avg)} | ${f(p.blender.coldWallMs.avg)} | ${f(p.forma.coldPeakMB.avg)} | ${f(p.blender.coldPeakMB.avg)} | ${p.forma.tris} / ${p.blender.tris} | ${p.forma.glbKB} / ${p.blender.glbKB} | ${t.forma.tokens} / ${t.blender.tokens} |`
    }),
    '',
    'Warm = build + watertight check + GLB export in a running process. Cold = a new process for one piece, start to exit',
    '(includes starting Blender or Bun). Peak = the process\'s peak working set. Forma\'s CPU time can exceed its wall time:',
    'Bun runs its JIT and GC on other threads.',
    '',
  ]
  return lines.join('\n')
}

/* --------------------------------------------------------------- main ---- */

mkdirSync(ROUND_DIR, { recursive: true })
if (!existsSync(BLENDER)) throw new Error(`no Blender at ${BLENDER} (--blender <path>)`)
const rounds: Round[] = []
for (let k = 1; k <= ROUNDS; k++) {
  const file = path.join(ROUND_DIR, `round-${k}.json`)
  if (existsSync(file)) {
    rounds.push(JSON.parse(readFileSync(file, 'utf8')))
    console.log(`round ${k}: kept from ${file}`)
    continue
  }
  const r = await oneRound(k)
  writeFileSync(file, JSON.stringify(r, null, 1))
  rounds.push(r)
}
const s = summary(rounds)
writeFileSync(path.join(OUT, 'summary.json'), JSON.stringify(s, null, 1))
writeFileSync(path.join(OUT, 'tables.md'), markdown(s))
console.log(markdown(s))
