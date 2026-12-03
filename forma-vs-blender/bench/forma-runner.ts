/**
 * Forma side of the Blender-vs-Forma benchmark (bench/run.ts runs it),
 * the counterpart of blender-runner.py with the same report:
 *
 *   bun bench/forma-runner.ts --ids a,b --runs N --out <dir> --report <file.json>
 *
 * Evaluates each models/forma/<id>.forma N times (strict, a fresh session
 * per piece), exports a GLB, checks it is watertight and manifold, and writes
 * per-run times plus the process's own CPU time and peak working set.
 */
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { loadForma } from 'forma-3d'
import { formaSource, glbTris } from './util'

const T_START = performance.now()
const args = process.argv.slice(2)
const opt = (name: string) => args[args.indexOf(`--${name}`) + 1]
const ids = opt('ids').split(',')
const runs = Number(opt('runs') ?? 1)
const out = opt('out')
mkdirSync(out, { recursive: true })

const engine = await loadForma()
const sources = Object.fromEntries(ids.map((id) => [id, formaSource(id)]))
const T_READY = performance.now()
const rows = []
for (let r = 0; r < runs; r++) {
  for (const id of ids) {
    const s = engine.createSession()
    const t0 = performance.now()
    const obs = s.eval(sources[id], { strict: true })
    if (!obs.ok) throw new Error(`${id}: ${obs.text.split('\n')[0]}`)
    const t1 = performance.now()
    const inv = s.invariants()
    const t2 = performance.now()
    const glb = s.exportBytes('glb')
    const file = path.join(out, `${id}.glb`)
    writeFileSync(file, glb)
    const t3 = performance.now()
    rows.push({
      id,
      run: r,
      buildMs: t1 - t0,
      checkMs: t2 - t1,
      exportMs: t3 - t2,
      nonManifold: inv.non_manifold_edges,
      boundary: inv.watertight ? 0 : 1,
      tris: glbTris(glb),
      glbBytes: statSync(file).size,
    })
  }
}

const cpu = process.cpuUsage()
writeFileSync(
  opt('report'),
  JSON.stringify({
    tool: 'forma',
    version: (JSON.parse(readFileSync(createRequire(import.meta.url).resolve('forma-3d/package.json'), 'utf8')) as { version: string }).version,
    rows,
    importMs: T_READY - T_START,
    cpuMs: (cpu.user + cpu.system) / 1000,
    // Bun reports the peak working set in KB on Windows.
    peakMB: process.resourceUsage().maxRSS / 1024,
  }),
)
