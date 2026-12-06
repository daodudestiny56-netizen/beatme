"""Renders the BeatMe hero loop: a dark game board with a mint wave of lit squares and drifting
glows. Every motion is periodic in the loop length, so the video loops seamlessly.

Usage: python make_hero.py <out_dir>
Writes hero.webm (VP9), hero.mp4 (H.264) and hero-poster.webp.
"""
import math
import subprocess
import sys
from pathlib import Path

import imageio_ffmpeg
import numpy as np
from PIL import Image

W, H = 640, 360
FPS = 24
SECONDS = 4
FRAMES = FPS * SECONDS

MINT = np.array([0x18, 0xEF, 0xB1], dtype=np.float32)
VIOLET = np.array([0x57, 0x00, 0xFF], dtype=np.float32)
LAVENDER = np.array([0xBB, 0x9B, 0xFF], dtype=np.float32)

ys, xs = np.mgrid[0:H, 0:W].astype(np.float32)

# Board geometry: 8x8 squares, centred, rotated slightly for depth.
BOARD = 300.0
CELL = BOARD / 8
ANGLE = math.radians(-12)
cx, cy = W * 0.5, H * 0.5
dx, dy = xs - cx, ys - cy
bx = (dx * math.cos(ANGLE) - dy * math.sin(ANGLE)) + BOARD / 2
by = (dx * math.sin(ANGLE) + dy * math.cos(ANGLE)) + BOARD / 2
inside = (bx >= 0) & (bx < BOARD) & (by >= 0) & (by < BOARD)
col = np.clip((bx // CELL).astype(np.int32), 0, 7)
row = np.clip((by // CELL).astype(np.int32), 0, 7)
fx, fy = (bx % CELL) / CELL, (by % CELL) / CELL
# Thin grid lines and a slightly brighter border.
line = inside & ((fx < 0.03) | (fx > 0.97) | (fy < 0.03) | (fy > 0.97))
edge = (np.abs(bx) < 1.2) | (np.abs(bx - BOARD) < 1.2) | (np.abs(by) < 1.2) | (np.abs(by - BOARD) < 1.2)
edge &= (bx > -1.5) & (bx < BOARD + 1.5) & (by > -1.5) & (by < BOARD + 1.5)
# Squares light up slightly inset, like tiles.
tile = inside & (fx > 0.10) & (fx < 0.90) & (fy > 0.10) & (fy < 0.90)
# Each square's phase along the diagonal sweep, plus a fixed per-square jitter.
rng = np.random.default_rng(7)
jitter = rng.random((8, 8)).astype(np.float32) * 0.35
phase = ((col + row) / 14.0 + jitter[row, col]).astype(np.float32)


def glow(px, py, radius):
    return np.exp(-(((xs - px) ** 2 + (ys - py) ** 2) / (2 * radius * radius)))


def frame(i):
    t = i / FRAMES  # 0..1, periodic
    img = np.zeros((H, W, 3), dtype=np.float32)
    # Drifting glows on circular paths (period = loop length).
    a = 2 * math.pi * t
    img += glow(cx + 150 * math.cos(a), cy + 60 * math.sin(a), 140)[..., None] * VIOLET * 0.22
    img += glow(cx - 160 * math.cos(a + 1.3), cy - 50 * math.sin(a + 1.3), 120)[..., None] * MINT * 0.10
    # Board lines.
    img[line] = img[line] * 0.4 + np.array([255, 255, 255], np.float32) * 0.10
    img[edge] = img[edge] * 0.3 + np.array([255, 255, 255], np.float32) * 0.22
    # Mint wave: each square peaks once per loop as the sweep passes it.
    wave = 0.5 + 0.5 * np.cos(2 * math.pi * (t - phase))
    intensity = (wave**10).astype(np.float32)
    lit = tile & (intensity > 0.02)
    colour = np.where(((col + row) % 5 == 0)[..., None], LAVENDER, MINT)
    img[lit] = img[lit] * (1 - intensity[lit, None] * 0.8) + colour[lit] * intensity[lit, None] * 0.85
    # Vignette keeps the edges black, which also compresses well.
    vignette = np.clip(1.25 - (((xs - cx) / W) ** 2 + ((ys - cy) / H) ** 2) * 2.2, 0, 1)
    img *= vignette[..., None]
    return np.clip(img, 0, 255).astype(np.uint8)


def encode(out, args):
    ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
    cmd = [ffmpeg, "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24",
           "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-", *args, "-an", str(out)]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    for frame_bytes in FRAMES_CACHE:
        proc.stdin.write(frame_bytes)
    proc.stdin.close()
    if proc.wait() != 0:
        raise SystemExit(f"ffmpeg failed for {out}")


out_dir = Path(sys.argv[1])
out_dir.mkdir(parents=True, exist_ok=True)
frames = [frame(i) for i in range(FRAMES)]
FRAMES_CACHE = [f.tobytes() for f in frames]

encode(out_dir / "hero.webm", ["-c:v", "libvpx-vp9", "-b:v", "0", "-crf", "50", "-row-mt", "1",
                               "-deadline", "good", "-cpu-used", "1", "-pix_fmt", "yuv420p"])
encode(out_dir / "hero.mp4", ["-c:v", "libx264", "-preset", "veryslow", "-crf", "34",
                              "-tune", "animation", "-pix_fmt", "yuv420p", "-movflags", "+faststart"])
Image.fromarray(frames[FRAMES // 3]).save(out_dir / "hero-poster.webp", quality=55, method=6)

for name in ["hero.webm", "hero.mp4", "hero-poster.webp"]:
    print(f"{name}: {(out_dir / name).stat().st_size / 1024:.1f} KB")
