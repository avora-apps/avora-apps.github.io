"""Make a News Pulse hero video with Blender (3D, rendered headless) + code-made post effects.

    python _tools/pulse_video.py <slug> [--preset network|orbit|helix] [--seed N] [--seconds 6]

Result: pulse/video/<slug>.mp4 (1280x720, H.264, no audio, loops). Set "video": "<slug>.mp4" on the post.
Needs: Blender (env BLENDER, PATH, or the default Windows install), ffmpeg, Pillow + numpy.
No credits are spent. Typical size 1-4 MB.
"""
import argparse
import glob
import os
import shutil
import subprocess
import sys
import tempfile

import numpy as np
from PIL import Image, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.normpath(os.path.join(HERE, ".."))


def find_blender():
    cands = [os.environ.get("BLENDER"), shutil.which("blender")]
    cands += sorted(glob.glob(r"C:\Program Files\Blender Foundation\Blender *\blender.exe"), reverse=True)
    for c in cands:
        if c and os.path.exists(c):
            return c
    sys.exit("Blender not found (set BLENDER=path to blender executable)")


def post(src, dst, vignette):
    """Bloom (glow around bright areas), vignette and a little film grain."""
    im = np.asarray(Image.open(src).convert("RGB"), dtype=np.float32) / 255.0
    lum = im.max(axis=2, keepdims=True)
    bright = Image.fromarray((np.clip((lum - 0.35) / 0.65, 0, 1) * im * 255).astype(np.uint8))
    glow = sum(np.asarray(bright.filter(ImageFilter.GaussianBlur(r)), dtype=np.float32) / 255.0 * w
               for r, w in ((4, 0.6), (14, 0.7), (40, 0.6)))
    out = 1 - (1 - im) * (1 - np.clip(glow, 0, 1))  # screen blend
    out *= vignette
    out += np.random.normal(0, 0.012, out.shape).astype(np.float32)
    Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8)).save(dst)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("slug")
    ap.add_argument("--preset", default="network", choices=["network", "orbit", "helix"])
    ap.add_argument("--seed", type=int, default=None)
    ap.add_argument("--seconds", type=float, default=6)
    ap.add_argument("--samples", type=int, default=24)
    a = ap.parse_args()
    seed = a.seed if a.seed is not None else sum(map(ord, a.slug))
    frames = int(a.seconds * 24)
    tmp = tempfile.mkdtemp(prefix="pulsevid_")
    raw, fx = os.path.join(tmp, "raw"), os.path.join(tmp, "fx")
    os.makedirs(raw)
    os.makedirs(fx)
    cmd = [find_blender(), "-b", "--factory-startup", "--python", os.path.join(HERE, "pulse_scene.py"), "--",
           "--preset", a.preset, "--seed", str(seed), "--out", raw, "--frames", str(frames), "--samples", str(a.samples)]
    r = subprocess.run(cmd, capture_output=True, text=True)
    pngs = sorted(glob.glob(os.path.join(raw, "f_*.png")))
    if len(pngs) < frames:
        print(r.stdout[-3000:], r.stderr[-3000:])
        sys.exit(f"Blender rendered {len(pngs)}/{frames} frames")
    h, w = np.asarray(Image.open(pngs[0])).shape[:2]
    yy, xx = np.mgrid[0:h, 0:w]
    d = np.sqrt(((xx - w / 2) / (w / 2)) ** 2 + ((yy - h / 2) / (h / 2)) ** 2)
    vignette = np.clip(1.15 - 0.45 * d ** 1.6, 0, 1)[..., None].astype(np.float32)
    for i, p in enumerate(pngs, 1):
        post(p, os.path.join(fx, f"g_{i:04d}.png"), vignette)
    os.makedirs(os.path.join(REPO, "pulse", "video"), exist_ok=True)
    out = os.path.join(REPO, "pulse", "video", f"{a.slug}.mp4")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", "24", "-i", os.path.join(fx, "g_%04d.png"),
                    "-c:v", "libx264", "-preset", "slow", "-crf", "27", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an", out],
                   check=True)
    shutil.rmtree(tmp, ignore_errors=True)
    print(f"video: {out} ({os.path.getsize(out) // 1024} KB)")


if __name__ == "__main__":
    main()
