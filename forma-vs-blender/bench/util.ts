import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
export const FORMA_SRC = path.join(ROOT, 'models/forma')
export const BLENDER_SRC = path.join(ROOT, 'models/blender')

/** Ids of every .forma source, sorted. */
export function formaIds(): string[] {
  return readdirSync(FORMA_SRC)
    .filter((f) => f.endsWith('.forma'))
    .map((f) => f.slice(0, -'.forma'.length))
    .sort()
}

export const formaSource = (id: string) => readFileSync(path.join(FORMA_SRC, `${id}.forma`), 'utf8')

/** Triangles in a GLB's index (or position) accessors, read from its JSON chunk. */
export function glbTris(glb: Uint8Array): number {
  const view = new DataView(glb.buffer, glb.byteOffset, glb.byteLength)
  const len = view.getUint32(12, true)
  const json = JSON.parse(new TextDecoder().decode(glb.subarray(20, 20 + len))) as {
    accessors: { count: number }[]
    meshes: { primitives: { indices?: number; attributes: { POSITION: number } }[] }[]
  }
  let tris = 0
  for (const m of json.meshes) for (const p of m.primitives) tris += json.accessors[p.indices ?? p.attributes.POSITION].count / 3
  return tris
}
