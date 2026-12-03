# Forma vs Blender, on my device

My numbers, on my device, comparing [Forma](https://github.com/wrong-nebula/forma) 0.4.2 (`forma-3d` WASM on [Bun](https://bun.sh) 1.4.5) and headless [Blender](https://www.blender.org) 5.3.0 (`bpy` + `bmesh`) on one narrow workflow: scripting 10 furniture pieces to closed, manifold GLB files. Run on a 2015 laptop (Intel Core i5-6300U, 4 threads, 16 GB RAM, Windows 10, no GPU)—a personal, single-device test, not an official, general, or definitive comparison; see the [Forma repository](https://github.com/wrong-nebula/forma) for Forma's own published benchmarks on newer hardware.

![Forma vs Blender benchmark chart](results/chart.png)

## Headline results

What was measured here (mean of 5 sequential rounds, CPU 2.6–8.2 % busy at start). Full min/avg/max and per-piece numbers are in [RESULTS.md](RESULTS.md).

| Metric | Forma 0.4.2 | Blender 5.3.0 | Blender ÷ Forma |
|---|---:|---:|---:|
| Warm session, all 10 pieces → GLB | **104 ms** | **1,636 ms** | **16×** |
| New process per piece, all 10 pieces (wall) | **1,391 ms** | **18,737 ms** | **13×** |
| Empty process start (no work) | **42.0 ms** | **1,263 ms** | **30×** |
| CPU time (warm session, library 5×) | **1,224 ms** | **16,519 ms** | **13×** |
| Peak memory (warm session) | **60.6 MB** | **203 MB** | **3.3×** |
| Install size on disk | **0.80 MB** (+ 110 MB Bun) | **958 MB** | **8.6×** (`1198×` pkg only) |
| Source code (10 pieces, ≈tokens) | **1,149** | **1,191** (+ 1,385 `lib.py`) | **2.2×** (`1.0×` pieces only) |

## What this is — and isn't

- **My numbers, on my device.** Everything here was measured on a single 2015 laptop (Intel Core i5-6300U, 4 threads, 16 GB RAM, Windows 10, no GPU). It is a personal measurement of these 10 scripts, not a general or definitive benchmark.
- **Not Forma's official figures.** Forma's own published tests and benchmarks run much faster on newer hardware and their own cases, and modern machines will be faster for both tools. See the [Forma repository](https://github.com/wrong-nebula/forma) for Forma's own benchmarks.
- **One narrow scripted-modeling task.** Blender is a full 3D suite and does far more than headless solid modeling. This only compares writing 10 parameterized furniture pieces from code, checking they are closed and manifold, and exporting GLB.
- **Forma's GLBs are ~1.8× larger.** Across the 10 pieces here, Blender writes smaller GLB files.
- **Install size includes Bun.** The [`forma-3d`](https://www.npmjs.com/package/forma-3d) npm package is 0.80 MB; adding the 110 MB Bun runtime brings it to 8.6× smaller than Blender's 958 MB portable build.
- **Blender's scripts rely on a helper library.** The 10 piece files are about the same size (1,191 vs 1,149 ≈tokens), only because [models/blender/lib.py](models/blender/lib.py) wraps primitives, bevels, exact booleans, materials, and GLB export in another 1,385 ≈tokens. Plain `bpy` would be longer.
- **Cold start dominates per-process runs.** Starting an empty headless Blender process took 1,263 ms on this machine, which accounts for most of its per-process wall time.
- **Triangle counts differ per piece.** All 10 pieces pass closed and manifold checks in both tools, but bevel and tessellation behavior differ; see the per-piece table in [RESULTS.md](RESULTS.md).
- **Bun CPU time exceeds wall time.** Bun runs JIT compilation and garbage collection on background threads, so its warm-session CPU time (1,224 ms) is higher than its wall time (740 ms).

## How this compares with Forma's own figures

The [Forma](https://github.com/wrong-nebula/forma) project lists headline figures of a 1.1 MB build ("800× smaller" than Blender), "77× faster", "100× lighter" on RAM, and "saves up to 15.5× tokens". My run on this machine measured smaller ratios, largely because of the test set, hardware, and method choices:

- **Simple test set:** these 10 pieces are deliberately simple—mostly boxes, cylinders, and a few revolves with a handful of booleans and bevels each (84 to ~2,200 triangles; see [RESULTS.md](RESULTS.md)). With small work per piece, fixed overhead weighs more than it does on Forma's own heavier test cases.
- **Speed (13–30× here):** 16× in a warm session (which leaves out Blender's startup), 13× with a new process per piece, and 30× for an empty-process start—measured on one 2015 laptop across these 10 pieces.
- **Memory (3.3× here):** measured across the whole Bun process (`60.6 MB` vs `203 MB`). Subtracting ~31 MB for an empty Bun process leaves roughly 30 MB for Forma's own increment—roughly 6–7× against Blender's 203 MB.
- **Tokens (1.0× pieces only, 2.2× with `lib.py`):** the Blender scripts use a hand-written 1,385-token helper ([models/blender/lib.py](models/blender/lib.py)). Plain `bpy` without helpers would be much longer, where larger savings are plausible.
- **Size (1198× package only, 8.6× with Bun):** `forma-3d` is 0.80 MB on disk here against this 958 MB Blender install; adding the 110 MB Bun runtime brings it to ~111 MB (8.6×).

See [RESULTS.md](RESULTS.md#how-this-compares-with-formas-own-figures) for the fuller breakdown, or [github.com/wrong-nebula/forma](https://github.com/wrong-nebula/forma) for Forma's own benchmarks.

## Quick start

Requires [Bun](https://bun.sh) and a [Blender](https://download.blender.org/release/) executable (tested with Blender 5.3.0 portable). Run commands from the `forma-vs-blender/` folder of [YashM20/benchmarks](https://github.com/YashM20/benchmarks):

```sh
git clone https://github.com/YashM20/benchmarks.git
cd benchmarks/forma-vs-blender
bun install
```

Set `BLENDER` to your Blender binary (or pass `--blender <path>`, or have `blender` on `PATH`), then run:

```sh
bun run bench
```

Completed rounds are saved under `results/rounds/` and skipped if you rerun. Delete `results/rounds/` to start over. Common flags:

```sh
bun run bench -- --rounds 5 --cold 3 --warm 5 --idle 0.25 --blender /path/to/blender
```

Pass `--force` to skip the idle-CPU wait. To regenerate `results/chart.png` and `results/chart.html` from `results/summary.json` (requires Chrome, or set `CHROME`):

```sh
bun run chart
```

## Folder layout

```text
bench/
  run.ts              Orchestrator: idle check, rounds, summary.json, tables.md
  forma-runner.ts     Forma runner (eval, invariant check, GLB export, CPU/RAM)
  blender-runner.py   Blender runner (build, bmesh check, GLB export, CPU/RAM)
  chart.ts            Renders results/chart.html and results/chart.png via Chrome
  util.ts             Shared paths and GLB triangle counter
models/
  forma/*.forma       10 furniture pieces in Forma's DSL
  blender/*.py        The same 10 pieces in Blender Python
  blender/lib.py      Shared bpy/bmesh helper library for the Blender pieces
results/
  chart.png           Shareable 1600×1000 summary chart
  summary.json        Full aggregated numbers (min, avg, median, max)
  tables.md           Generated Markdown tables
  rounds/round-*.json Raw per-round data (rounds 1–5)
```

## Further reading

- [METHOD.md](METHOD.md) — exact measurement setup, fairness choices, metric definitions, token-counting rule, and reproduction details.
- [RESULTS.md](RESULTS.md) — full min/avg/max headline table, per-piece numbers, and notes on reading the data.

## License

MIT — see [LICENSE](../LICENSE).
