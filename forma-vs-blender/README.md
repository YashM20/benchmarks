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

## What this is — and isn't

- **My numbers, on my device.** It is a personal measurement of these 10 scripts, not a general or definitive benchmark.
- **Not Forma's official figures.** Forma's own published tests and benchmarks run much faster on newer hardware and their own cases. See the [Forma repository](https://github.com/wrong-nebula/forma) for Forma's own benchmarks.
- **Simple test set:** these 10 pieces are deliberately simple—mostly boxes, cylinders, and a few revolves with a handful of booleans and bevels each.
- **One narrow scripted-modeling task.** Blender is a full 3D suite and does far more than headless solid modeling.
- **Forma's GLBs are ~1.8× larger.**
- **Blender's scripts rely on a helper library.** The 10 piece files are about the same size (1,191 vs 1,149 ≈tokens), only because [models/blender/lib.py](models/blender/lib.py) wraps primitives, bevels, exact booleans, materials, and GLB export in another 1,385 ≈tokens.

## Further reading

- [METHOD.md](METHOD.md) — exact measurement setup, fairness choices, metric definitions, token-counting rule, and reproduction details.
- [RESULTS.md](RESULTS.md) — full min/avg/max headline table, per-piece numbers, and notes on reading the data.

## License

MIT — see [LICENSE](../LICENSE).
