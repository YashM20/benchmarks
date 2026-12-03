# Results: Forma vs Blender, on my device

My numbers, on my device, recorded on **2026-12-03** on a 2015 laptop (Intel Core i5-6300U @ 2.40 GHz, 4 threads, 16 GB RAM, Windows 10 `10.0.19045`, no GPU), comparing [Forma](https://github.com/wrong-nebula/forma) `0.4.2` ([Bun](https://bun.sh) `1.4.5`) and headless [Blender](https://www.blender.org) `5.3.0` on these 10 furniture scripts.

These are single-device measurements of one narrow scripted-modeling workflow in [YashM20/benchmarks](https://github.com/YashM20/benchmarks/tree/main/forma-vs-blender)—not Forma's official figures and not a general or definitive Forma vs Blender result. Forma's own published tests and benchmarks run much faster on newer hardware and their own cases (see the [Forma repository](https://github.com/wrong-nebula/forma)), and modern machines will be faster for both tools.

Five rounds were run sequentially on an idle CPU (starting busyness: `3.9 %, 3.6 %, 3 %, 8.2 %, 2.6 %`). All 10 pieces exported to GLB and passed closed/manifold checks (0 non-manifold edges, 0 boundary edges) in both tools. See [METHOD.md](METHOD.md) for how each metric was measured.

## Headline (5 rounds: min / avg / max)

Per-round figures are medians; table cells show **min / avg / max** across the 5 rounds, and ratios compare the 5-round averages (`Blender ÷ Forma`).

| Metric | Forma min / avg / max | Blender min / avg / max | Blender ÷ Forma (avg) |
|---|---:|---:|---:|
| Whole library, warm session (build + check + GLB), ms | 96.9 / **104** / 119 | 1,532 / **1,636** / 1,889 | 16× |
| Whole library, a new process per piece (wall), ms | 1,333 / **1,391** / 1,533 | 17,777 / **18,737** / 21,354 | 13× |
| Empty process start (no work), ms | 40.3 / **42.0** / 45.6 | 1,230 / **1,263** / 1,344 | 30× |
| CPU time of a session building the library 5×, ms | 1,125 / **1,224** / 1,358 | 15,891 / **16,519** / 17,125 | 13× |
| Peak memory of that session, MB | 59.8 / **60.6** / 62.4 | 201 / **203** / 204 | 3.3× |
| Wall time of that session, ms | 679 / **740** / 921 | 9,358 / **10,109** / 11,576 | 14× |
| Install size, MB | 0.80 (+ Bun 110) | 958 | 1198× (8.6× with Bun) |
| Source for the 10 pieces, lines / ≈tokens | 48 / 1,149 | 68 / 1,191 (+ `lib.py` 146 / 1,385) | 1.0× (2.2× with `lib.py`) |

## Per piece (averages across 5 rounds)

- **Warm:** build + watertight check + GLB export inside a running process.
- **Cold:** a new process for one piece, spawn to exit (includes Bun or Blender startup).
- **Peak:** peak working set of the cold single-piece process.
- **≈tokens:** `characters / 4` of code lines only (excluding comments, docstrings, and blank lines; Blender column excludes `lib.py`).

| Piece | Forma warm ms | Blender warm ms | × | Forma cold ms | Blender cold ms | Forma peak MB | Blender peak MB | Tris (F / B) | GLB KB (F / B) | ≈tokens (F / B) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `bed_king` | 6.98 | 135 | 19× | 133 | 1,913 | 46.0 | 172 | 398 / 874 | 44.4 / 48 | 164 / 162 |
| `bedside_table` | 7.91 | 131 | 17× | 133 | 1,779 | 47.3 | 171 | 472 / 316 | 51.5 / 15.7 | 145 / 152 |
| `desk` | 8.60 | 63.1 | 7.3× | 123 | 1,778 | 45.2 | 170 | 222 / 152 | 24.8 / 9.1 | 93 / 100 |
| `dining_chair` | 7.65 | 155 | 20× | 138 | 1,874 | 49.1 | 172 | 342 / 352 | 37.5 / 15.8 | 126 / 133 |
| `dining_table` | 5.61 | 112 | 20× | 122 | 1,823 | 45.1 | 170 | 216 / 220 | 23.8 / 10.3 | 82 / 90 |
| `pendant_lamp` | 22.0 | 284 | 13× | 190 | 1,999 | 53.1 | 176 | 1010 / 1176 | 107.9 / 54 | 110 / 103 |
| `planter` | 21.9 | 178 | 8.1× | 171 | 1,863 | 52.7 | 179 | 2238 / 2160 | 237.5 / 110.9 | 74 / 80 |
| `sofa_3seat` | 17.7 | 469 | 27× | 170 | 2,183 | 52.9 | 176 | 630 / 1346 | 67.8 / 61.8 | 172 / 174 |
| `tv_unit` | 2.55 | 47.4 | 19× | 103 | 1,734 | 41.6 | 170 | 84 / 84 | 9.9 / 4.6 | 62 / 72 |
| `wardrobe_3door` | 2.95 | 60.6 | 21× | 108 | 1,791 | 41.7 | 170 | 144 / 108 | 16.9 / 7.1 | 121 / 125 |

## Reading the numbers

### What was measured here

- **Warm-session build time was 16× faster here (7.3×–27× per piece).** Once running, Forma built, checked, and wrote all 10 GLBs in 104 ms versus 1,636 ms for Blender. The widest gap was `sofa_3seat` (17.7 vs 469 ms, 27×), which chains exact boolean unions across several beveled parts. The narrowest gaps were `desk` (8.60 vs 63.1 ms, 7.3×) and `planter` (21.9 vs 178 ms, 8.1×).
- **Cold-start overhead dominated per-process runs.** On this laptop, an empty headless Blender process took 1,263 ms versus 42.0 ms for Bun (30×). Across 10 separate processes, most of Blender's 18,737 ms cold total was process startup; Forma's 10 cold processes finished in 1,391 ms.
- **Memory and disk footprints.** Forma peaked at 60.6 MB in a warm session (41.6–53.1 MB per cold piece) versus Blender's 203 MB (170–179 MB per cold piece). On disk, [`forma-3d`](https://www.npmjs.com/package/forma-3d) is 0.80 MB; including the 110 MB Bun runtime puts it at 8.6× smaller than Blender's 958 MB portable install.
- **CPU time exceeded wall time in both warm sessions.** Forma used 1,224 ms of CPU time across 740 ms of wall time because Bun runs JIT compilation and GC on worker threads; Blender used 16,519 ms of CPU time across 10,109 ms of wall time.
- **Forma's GLB files were ~1.8× larger.** Every piece except `bed_king` (44.4 vs 48 KB) produced a larger GLB in Forma—often around 2× larger (`planter` 237.5 vs 110.9 KB, `pendant_lamp` 107.9 vs 54 KB, `tv_unit` 9.9 vs 4.6 KB).
- **Script size depended on Blender's helper library.** The 10 piece scripts had nearly the same token counts (1,149 vs 1,191), because Blender's scripts rely on 1,385 ≈tokens of helpers in [models/blender/lib.py](models/blender/lib.py) (2,576 ≈tokens total, 2.2×).

### What these numbers don't say

- **They are not official Forma benchmarks or general hardware results.** These are my numbers from one 2015 4-thread laptop on Windows 10. Forma's own published benchmarks in the [Forma repository](https://github.com/wrong-nebula/forma) run much faster on newer hardware and their own cases, and modern machines will be faster for both tools.
- **They do not compare identical triangle meshes.** Every piece is closed and manifold in both tools, but bevel and tessellation behavior produce different triangle counts on most pieces (for example, `sofa_3seat` is 630 vs 1,346 triangles and `bedside_table` is 472 vs 316; only `tv_unit` matches at 84 / 84).
- **They do not compare Blender as a whole.** Blender is a full 3D suite built for interactive modeling, rendering, rigging, animation, sculpting, and compositing, and does far more than headless geometry scripting. This only measures one narrow scripted-modeling and GLB-export task.

## How this compares with Forma's own figures

The [Forma](https://github.com/wrong-nebula/forma) project's headline figures describe a 1.1 MB build ("800× smaller" than Blender), "77× faster", "100× lighter" on RAM, and "saves up to 15.5× tokens".

This personal run measured smaller ratios on my device with my test harness. The gap comes down to the test set and what each setup measures:

- **Simple test set:** The 10 pieces here are deliberately simple—mostly boxes, cylinders, and a few revolves with a handful of booleans and bevels each (84 to 2,238 triangles; see the per-piece table above). Because the geometry work per piece is small, fixed costs weigh more heavily here than in Forma's own heavier test cases.
- **Speed — 13–30× here:** Depending on the measure, Forma ran 16× faster in a warm session (`104 ms` vs `1,636 ms`), 13× faster when spawning a new process per piece (`1,391 ms` vs `18,737 ms`), and 30× faster on an empty-process start (`42.0 ms` vs `1,263 ms`). The warm-session number intentionally excludes Blender's startup, and every timing comes from one 2015 laptop running these 10 furniture scripts only.
- **Memory — 3.3× whole process (roughly 6–7× increment):** The headline 3.3× (`60.6 MB` vs `203 MB`) measures peak working set for the entire Bun process. Because an empty Bun process uses about 31 MB on its own, Forma's increment above empty Bun is roughly `60.6 − 31 ≈ 30 MB`; compared against Blender's `203 MB`, that is roughly 6–7× (`203 ÷ 30 ≈ 6.8×`).
- **Tokens — 1.0× pieces only, 2.2× with helper library:** Piece for piece, the scripts are almost the same length (`1,149` vs `1,191` ≈tokens) because the Blender side delegates boilerplate to a hand-written helper library ([models/blender/lib.py](models/blender/lib.py), `1,385` ≈tokens). Counting the helper brings Blender to `2,576` ≈tokens (`2.2×`). Writing the same 10 pieces directly against plain `bpy` without helpers would be much longer, which is the kind of comparison where larger token savings are plausible.
- **Install size — 1198× package only, 8.6× with Bun:** On disk here, the [`forma-3d`](https://www.npmjs.com/package/forma-3d) npm package is `0.80 MB`, which is `1198×` smaller than this `958 MB` portable Blender build. Counting the `110 MB` Bun runtime brings the combined footprint to `111 MB` (`0.80 + 110`), or `8.6×` smaller.

These numbers reflect my device and my method. Readers looking for Forma's own benchmarks and test cases should refer to [github.com/wrong-nebula/forma](https://github.com/wrong-nebula/forma).

## Raw data

- [results/summary.json](results/summary.json) — full aggregated metrics (`min`, `avg`, `median`, `max`), per-piece stats, install sizes, and token counts.
- [results/tables.md](results/tables.md) — Markdown tables generated directly by [bench/run.ts](bench/run.ts).
- [results/rounds/round-1.json](results/rounds/round-1.json), [round-2.json](results/rounds/round-2.json), [round-3.json](results/rounds/round-3.json), [round-4.json](results/rounds/round-4.json), [round-5.json](results/rounds/round-5.json) — raw per-round data with timestamps and before/after CPU busyness.
- [results/chart.png](results/chart.png) and [results/chart.html](results/chart.html) — chart generated from `results/summary.json`.
