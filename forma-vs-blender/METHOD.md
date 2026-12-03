# Methodology

This document describes how the [forma-vs-blender](https://github.com/YashM20/benchmarks/tree/main/forma-vs-blender) benchmark in [YashM20/benchmarks](https://github.com/YashM20/benchmarks) was measured, what each metric represents, and how to run it on your own device.

This is a personal measurement of one narrow scripted-modeling workflow on my device (a 2015 laptop: Intel Core i5-6300U, 4 threads, 16 GB RAM, Windows 10, no GPU)—not an official, general, or definitive Forma vs Blender benchmark. Forma's own published tests and benchmarks run much faster on newer hardware and their own cases (see the [Forma repository](https://github.com/wrong-nebula/forma)), modern machines will be faster for both tools, and Blender is a full 3D suite that covers far more than headless geometry scripting.

## What is compared

The benchmark builds the same 10 furniture pieces in both tools:

- `bed_king`
- `bedside_table`
- `desk`
- `dining_chair`
- `dining_table`
- `pendant_lamp`
- `planter`
- `sofa_3seat`
- `tv_unit`
- `wardrobe_3door`

Both implementations use the same dimensions, coordinate system (Z-up metres, front facing `-Y`, origin at bottom centre), materials, and modeling operations (boxes, cylinders, spheres, bevels, revolves, shells, tubes, subdivision, and exact boolean unions/differences).

- **Forma:** [Forma](https://github.com/wrong-nebula/forma) `0.4.2` via [`forma-3d`](https://www.npmjs.com/package/forma-3d) (WASM geometry engine), executed by [Bun](https://bun.sh) `1.4.5` in [bench/forma-runner.ts](bench/forma-runner.ts). Sources live in `models/forma/*.forma` and are evaluated with `{ strict: true }`.
- **Blender:** [Blender](https://www.blender.org) `5.3.0` (official portable build from [download.blender.org/release](https://download.blender.org/release/)), executed headless with `-b --factory-startup -noaudio` via [bench/blender-runner.py](bench/blender-runner.py). Sources live in `models/blender/*.py` backed by [models/blender/lib.py](models/blender/lib.py) (`bpy` + `bmesh`).

Every piece is exported to a `.glb` file on disk and verified to be closed and manifold (0 non-manifold edges, 0 boundary edges). The orchestrator fails the run if any piece fails this check. All 10 pieces pass in both tools.

## Test machine

- **CPU:** Intel Core i5-6300U @ 2.40 GHz (2015 laptop, 4 threads)
- **RAM:** 16 GB
- **OS:** Windows 10 (`Windows_NT 10.0.19045`)
- **GPU:** None used (CPU-only headless execution)
- **Date run:** 2026-12-03

## How each round runs

[bench/run.ts](bench/run.ts) executes 5 rounds sequentially.

1. **Idle CPU gate.** Before starting each round, the harness samples CPU utilization over 3 seconds and waits until total CPU busyness is under 25 % (`--idle 0.25`), checking every 30 seconds for up to 60 minutes. Actual busyness at the start of the 5 recorded rounds was `3.9 %, 3.6 %, 3 %, 8.2 %, 2.6 %`.
2. **Empty process start (3× per tool).** Spawns `bun -e 0` against `blender -b --factory-startup -noaudio --python-expr pass` three times each, interleaved and alternating which tool goes first. Records median wall time per round.
3. **Cold runs (3× per piece per tool).**
   - First runs one unrecorded warm-up process per tool on the first piece (`bed_king`) so binaries and libraries are in the OS disk cache for both tools.
   - Then runs 3 cold passes across all 10 pieces. Each measurement spawns a fresh process for a single piece: startup, load/import, build, watertight/manifold check, GLB write, and exit.
   - Tool order alternates on every piece and pass (`order(i + ids.indexOf(id))`).
4. **Warm session (1 process per tool, 5 passes).**
   - Spawns one process per tool (alternating which tool runs first across rounds) that loads the engine/modules once and loops over all 10 pieces 5 times (`--warm 5`).
   - Pass 0 is dropped as warm-up. Passes 1–4 give the per-piece warm median (`buildMs + checkMs + exportMs`).

Within each round, repeated trials are summarized with the **median**. Whole-library times (`warmLibraryMs`, `coldLibraryMs`) are the sum of the 10 per-piece medians for that round. Across the 5 rounds, `results/summary.json` records **min**, **avg** (mean), **median**, and **max**. Headline figures use the mean across rounds alongside min and max.

## Fairness choices

- **Exact booleans in both tools.** Blender's `add()` and `cut()` in [models/blender/lib.py](models/blender/lib.py) use the `BOOLEAN` modifier with `solver = "EXACT"` and `material_mode = "TRANSFER"`, matching Forma's exact boolean union/difference semantics rather than Blender's faster, less strict float solver.
- **Clean headless startup.** Blender runs with `-b --factory-startup -noaudio` so user preferences, add-ons, UI initialization, and audio devices do not skew timings or memory.
- **Fresh state per piece.** Forma creates a fresh `engine.createSession()` for every piece; Blender calls `lib.clear()` to remove all objects, meshes, curves, and materials between pieces.
- **Identical timed work.** Each piece measurement covers three phases: geometry construction (`buildMs`), watertight/manifold verification (`checkMs`), and writing the GLB file (`exportMs`).
- **Warm OS cache for cold runs.** Cold runs measure process startup and single-shot execution, not cold disk reads; both tools get one discarded process run before cold timings start.
- **Alternating order.** Tool order alternates across empty runs, cold piece runs, and warm sessions to avoid systematic bias from thermal state or background OS activity.
- **Self-reported CPU and memory.** Each runner reports its own process CPU time and peak working set:
  - Forma ([bench/forma-runner.ts](bench/forma-runner.ts)): `process.cpuUsage()` for CPU time and `process.resourceUsage().maxRSS / 1024` for peak working set (Bun reports `maxRSS` in KB on Windows).
  - Blender ([bench/blender-runner.py](bench/blender-runner.py)): `time.process_time()` for CPU time and Windows `K32GetProcessMemoryInfo` (`PeakWorkingSetSize`) via `ctypes` for peak working set.

## Metric definitions

- **Whole library, warm session (ms):** Sum of the 10 per-piece warm medians (`build + check + GLB export`) inside an already-running process, excluding process startup and pass 0.
- **Whole library, a new process per piece (wall, ms):** Sum of the 10 per-piece cold median wall times, measured from process spawn to exit by the parent process.
- **Empty process start (ms):** Wall time to launch and exit the runtime with a no-op script (`bun -e 0` vs `blender -b --factory-startup -noaudio --python-expr pass`).
- **CPU time of a session building the library 5× (ms):** Total process user + system CPU time reported by the warm-session runner across the whole 5-pass session (including startup and pass 0). Because Bun runs JIT and GC on worker threads, Forma's CPU time can exceed its wall time.
- **Wall time of that session (ms):** End-to-end wall clock time of the 5-pass warm session process.
- **Peak memory (MB):** Process peak working set in MiB (`bytes / 2^20`), reported for both the warm session and individual cold piece processes.
- **Install size (MB):** Recursive on-disk size in MiB of `node_modules/forma-3d` (`0.80 MB`) plus the `bun` executable (`110 MB`), compared against the portable Blender installation directory (`958 MB`).
- **Triangles:** Triangle count of the exported GLB (read from GLB accessors on Forma's side in [bench/util.ts](bench/util.ts) and via `calc_loop_triangles()` on Blender's side in [models/blender/lib.py](models/blender/lib.py)).

## Token-counting rule

Source size is computed by `sourceSize()` in [bench/run.ts](bench/run.ts):

1. Strip triple-quoted docstrings (`"""..."""`).
2. Drop blank lines and lines whose trimmed text starts with `#`.
3. Join the remaining code lines with `\n`.
4. Compute `lines` as the count of remaining lines, and `≈tokens` as `Math.round(characters / 4)`.

This counts only code that constructs geometry, excluding comments and formatting whitespace on both sides.

The 10 Blender piece files total **1,191 ≈tokens** (68 lines), nearly matching Forma's **1,149 ≈tokens** (48 lines). That parity exists only because the Blender scripts import [models/blender/lib.py](models/blender/lib.py), which adds another **1,385 ≈tokens** (146 lines) to wrap `bmesh` primitives, edge-filtered bevels, revolve, solidify/shell, curve tubes, exact booleans, Principled BSDF materials, and GLB export. Writing the 10 models directly against `bpy` and `bmesh` without a helper library would be longer.

## Reproducing

### Prerequisites

- [Bun](https://bun.sh) (tested with `1.4.5`)
- [Blender](https://download.blender.org/release/) (tested with `5.3.0` portable)
- Chrome or Chromium (optional; only needed for `bun run chart`)

> **Platform note:** `peak_mb()` in [bench/blender-runner.py](bench/blender-runner.py) queries Windows `kernel32.K32GetProcessMemoryInfo`, and Bun's `maxRSS` divisor assumes Windows KB units. Running on Linux or macOS requires adapting those two memory-reporting calls.

### Running the benchmark

```sh
git clone https://github.com/YashM20/benchmarks.git
cd benchmarks/forma-vs-blender
bun install
```

Provide the Blender executable via `BLENDER`, `--blender <path>`, or `PATH`:

```sh
# Example (PowerShell)
$env:BLENDER = "C:\path\to\blender.exe"
bun run bench
```

Supported CLI options (pass after `--` with `bun run bench`, or directly to `bun bench/run.ts`):

| Flag | Default | Meaning |
|---|---|---|
| `--rounds` | `5` | Number of sequential rounds |
| `--cold` | `3` | Cold process runs per piece per round |
| `--warm` | `5` | Passes per warm session (pass 0 dropped) |
| `--idle` | `0.25` | Max CPU busy fraction before starting a round |
| `--blender` | `$BLENDER` / `PATH` | Path to Blender executable |
| `--out` | `results` | Output directory for rounds, `summary.json`, and `tables.md` |
| `--force` | off | Start rounds immediately without waiting for an idle CPU |

Each finished round is saved to `results/rounds/round-<k>.json` and reused if you re-run `bun run bench`. Delete `results/rounds/` to start a fresh measurement.

### Regenerating the chart and checking types

```sh
bun run chart      # writes results/chart.html and results/chart.png (uses $CHROME or default Chrome paths)
bun run typecheck  # runs tsc --noEmit
```
