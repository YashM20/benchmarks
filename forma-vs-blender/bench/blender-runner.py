"""
Blender side of the Blender-vs-Forma benchmark (bench/run.ts runs it):

  blender -b --factory-startup -noaudio --python bench/blender-runner.py -- \
      --ids a,b --runs N --out <dir> --report <file.json>

Builds each piece in models/blender/<id>.py N times (emptying the file
between pieces), exports a GLB, checks it is closed and manifold, and writes
per-run times plus the process's own CPU time and peak working set.
"""
import ctypes
import ctypes.wintypes as wt
import importlib
import json
import os
import sys
import time

T_START = time.perf_counter()
argv = sys.argv[sys.argv.index("--") + 1:]
opt = {argv[i][2:]: argv[i + 1] for i in range(0, len(argv) - 1, 2)}
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "models", "blender"))
import lib  # noqa: E402


class PMC(ctypes.Structure):
    _fields_ = [("cb", wt.DWORD), ("PageFaultCount", wt.DWORD)] + [
        (n, ctypes.c_size_t) for n in (
            "PeakWorkingSetSize", "WorkingSetSize", "QuotaPeakPagedPoolUsage", "QuotaPagedPoolUsage",
            "QuotaPeakNonPagedPoolUsage", "QuotaNonPagedPoolUsage", "PagefileUsage", "PeakPagefileUsage")]


def peak_mb():
    k = ctypes.windll.kernel32
    k.GetCurrentProcess.restype = wt.HANDLE
    k.K32GetProcessMemoryInfo.argtypes = [wt.HANDLE, ctypes.POINTER(PMC), wt.DWORD]
    p = PMC()
    p.cb = ctypes.sizeof(p)
    k.K32GetProcessMemoryInfo(k.GetCurrentProcess(), ctypes.byref(p), p.cb)
    return p.PeakWorkingSetSize / 2**20


ids = opt["ids"].split(",")
runs = int(opt.get("runs", "1"))
out = opt["out"]
os.makedirs(out, exist_ok=True)
mods = {i: importlib.import_module(i) for i in ids}
T_READY = time.perf_counter()
rows = []
for r in range(runs):
    for i in ids:
        lib.clear()
        t0 = time.perf_counter()
        ob = mods[i].build()
        t1 = time.perf_counter()
        nm, bd, tris = lib.check(ob)
        t2 = time.perf_counter()
        path = os.path.join(out, f"{i}.glb")
        lib.export_glb(ob, path)
        t3 = time.perf_counter()
        rows.append({"id": i, "run": r, "buildMs": (t1 - t0) * 1e3, "checkMs": (t2 - t1) * 1e3, "exportMs": (t3 - t2) * 1e3,
                     "nonManifold": nm, "boundary": bd, "tris": tris, "glbBytes": os.path.getsize(path)})

with open(opt["report"], "w") as f:
    json.dump({"tool": "blender", "version": __import__("bpy").app.version_string, "rows": rows,
               "importMs": (T_READY - T_START) * 1e3, "cpuMs": time.process_time() * 1e3, "peakMB": peak_mb()}, f)
