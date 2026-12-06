"""Renders the BeatMe hero loop from four photos of games in the app being played: Ayo, chess,
draughts and Ludo.

Each shot gets a slow push-in and drift (a "Ken Burns" move), shots crossfade, and the last
shot fades back into the first, so the loop is seamless. A neutral grade and dark edges let the
footage sit on the black page.

Two versions are written from the same photos:
  hero-hd.webm / hero-hd.mp4   1152x1440 (1440p, 4:5 portrait), 30 fps, for good connections
  hero-sd.webm / hero-sd.mp4   384x480, 15 fps, about 40 KB, for slow or data-saving connections
  hero-poster.webp             768x960 first frame, shown while the video loads

Photos (Pexels licence, free to use; credited in docs/CREDITS.md). Use the full-size originals,
from https://images.pexels.com/photos/<id>/pexels-photo-<id>.jpeg:
  20382298  Hands playing Ayoayo, Abeokuta, Ogun State. Amusan John
  31115389  Outdoor chess game in Ado Ekiti, Ekiti State. Kold Shots
  33364886  Two young men playing checkers (draughts) outdoors. Made by Pixels
  20380445  Two men in white traditional attire playing Ludo. Eze Joshua

Usage: python make_hero.py <photos_dir> <out_dir>
"""
import subprocess
import sys
from pathlib import Path

import imageio_ffmpeg
import numpy as np
from PIL import Image, ImageEnhance

SHOT_SECONDS = 3.0  # four shots: a 12-second loop
FADE_SECONDS = 0.7
# (photo id, start centre x, start centre y, end centre x, end centre y, start zoom, end zoom)
SHOTS = [
    ("20382298", 0.42, 0.55, 0.50, 0.45, 1.05, 1.22),  # Ayo
    ("31115389", 0.50, 0.55, 0.53, 0.70, 1.04, 1.32),  # chess
    ("33364886", 0.58, 0.52, 0.60, 0.62, 1.00, 1.22),  # draughts
    ("20380445", 0.50, 0.52, 0.46, 0.66, 1.02, 1.30),  # Ludo
]
# Each photo is scaled so its widest 4:5 window is this many pixels across: at the tightest zoom
# the window is still wider than the 1152 px HD frame, so nothing is ever upscaled.
WORK_WINDOW = 1800


def load(photo_dir: Path, photo_id: str) -> Image.Image:
    img = Image.open(photo_dir / f"{photo_id}.jpg").convert("RGB")
    scale = WORK_WINDOW / min(img.width, img.height * 4 / 5)
    img = img.resize((round(img.width * scale), round(img.height * scale)), Image.Resampling.LANCZOS)
    # Neutral grade: calmer colour (no orange cast, to sit with the white, green and black
    # palette), a touch more contrast.
    img = ImageEnhance.Color(img).enhance(0.72)
    img = ImageEnhance.Contrast(img).enhance(1.08)
    return img


def ease(t: float) -> float:
    return t * t * (3 - 2 * t)


def frames(images: dict[str, Image.Image], w: int, h: int, fps: int):
    """Yields every frame of the loop as w x h RGB bytes."""
    ys, xs = np.mgrid[0:h, 0:w].astype(np.float32)
    vignette = np.clip(1.15 - (((xs - w / 2) / w) ** 2 * 1.6 + ((ys - h / 2) / h) ** 2 * 1.9), 0.25, 1)[..., None]

    def crop(img: Image.Image, cx: float, cy: float, zoom: float) -> np.ndarray:
        iw, ih = img.size
        base_w = min(iw, ih * w / h)
        cw, ch = base_w / zoom, base_w / zoom * h / w
        left = min(max(cx * iw - cw / 2, 0), iw - cw)
        top = min(max(cy * ih - ch / 2, 0), ih - ch)
        window = img.resize((w, h), Image.Resampling.LANCZOS, box=(left, top, left + cw, top + ch))
        return np.asarray(window, dtype=np.float32)

    shot_frames = int(SHOT_SECONDS * fps)
    fade_frames = int(FADE_SECONDS * fps)
    span = shot_frames + fade_frames

    def shot_frame(index: int, local: float) -> np.ndarray:
        sid, x0, y0, x1, y1, z0, z1 = SHOTS[index]
        # Moves run a little past the shot so crossfades blend two moving pictures.
        t = ease(min(max(local, 0.0), 1.0))
        return crop(images[sid], x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, z0 + (z1 - z0) * t)

    for f in range(shot_frames * len(SHOTS)):
        index, within = divmod(f, shot_frames)
        frame = shot_frame(index, within / span)
        # During the last fade_frames of a shot, crossfade into the next (wrapping to the first).
        if within >= shot_frames - fade_frames:
            mix = (within - (shot_frames - fade_frames)) / fade_frames
            nxt = (index + 1) % len(SHOTS)
            frame = frame * (1 - mix) + shot_frame(nxt, (within - shot_frames + fade_frames) / span - fade_frames / span) * mix
        yield np.clip(frame * vignette, 0, 255).astype(np.uint8)


def render(images, out_dir: Path, name: str, w: int, h: int, fps: int, webm: list[str], mp4: list[str]):
    """Streams the frames into both encoders at once, so no clip is ever held in memory."""
    def encoder(out: Path, args: list[str]):
        cmd = [imageio_ffmpeg.get_ffmpeg_exe(), "-y", "-loglevel", "error", "-f", "rawvideo",
               "-pix_fmt", "rgb24", "-s", f"{w}x{h}", "-r", str(fps), "-i", "-", *args,
               "-pix_fmt", "yuv420p", "-an", str(out)]
        return subprocess.Popen(cmd, stdin=subprocess.PIPE)

    procs = [encoder(out_dir / f"{name}.webm", ["-c:v", "libvpx-vp9", "-b:v", "0", *webm, "-row-mt", "1",
                                                  "-deadline", "good", "-g", str(fps * 9)]),
             encoder(out_dir / f"{name}.mp4", ["-c:v", "libx264", *mp4, "-movflags", "+faststart",
                                                 "-g", str(fps * 9)])]
    first = None
    for frame in frames(images, w, h, fps):
        first = frame if first is None else first
        for proc in procs:
            proc.stdin.write(frame.tobytes())
    for proc in procs:
        proc.stdin.close()
        if proc.wait() != 0:
            raise SystemExit(f"ffmpeg failed for {name}")
    return first


photo_dir, out_dir = Path(sys.argv[1]), Path(sys.argv[2])
out_dir.mkdir(parents=True, exist_ok=True)
images = {sid: load(photo_dir, sid) for sid, *_ in SHOTS}

first = render(images, out_dir, "hero-hd", 1152, 1440, 30,
               webm=["-crf", "36", "-cpu-used", "2"], mp4=["-preset", "slow", "-crf", "25"])
Image.fromarray(first).resize((768, 960), Image.Resampling.LANCZOS).save(
    out_dir / "hero-poster.webp", quality=62, method=6)
render(images, out_dir, "hero-sd", 384, 480, 15,
       webm=["-crf", "58", "-cpu-used", "1"], mp4=["-preset", "veryslow", "-crf", "42"])

for name in ["hero-hd.webm", "hero-hd.mp4", "hero-sd.webm", "hero-sd.mp4", "hero-poster.webp"]:
    print(f"{name}: {(out_dir / name).stat().st_size / 1024:.1f} KB")
