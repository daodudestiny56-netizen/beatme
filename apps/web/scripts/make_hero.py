"""Renders the BeatMe hero loop from three photos of Ayo being played in Nigeria.

Each shot gets a slow push-in and drift (a "Ken Burns" move), shots crossfade, and the last
shot fades back into the first, so the loop is seamless. A warm grade and dark edges let the
footage sit on the black page.

Photos (Pexels licence, free to use; credited in docs/CREDITS.md):
  20382298  Hands playing Ayoayo, Abeokuta, Ogun State. Amusan John
  38007348  A hand playing Ayo in a Nigerian market. jagaba
  20382294  A man in Abeokuta playing a traditional game. Amusan John

Usage: python make_hero.py <photos_dir> <out_dir>
Writes hero.webm (VP9), hero.mp4 (H.264) and hero-poster.webp.
"""
import subprocess
import sys
from pathlib import Path

import imageio_ffmpeg
import numpy as np
from PIL import Image, ImageEnhance

W, H = 384, 480  # 4:5 portrait
FPS = 15
SHOT_SECONDS = 3.0
FADE_SECONDS = 0.7
# (photo id, start centre x, start centre y, end centre x, end centre y, start zoom, end zoom)
SHOTS = [
    ("20382298", 0.42, 0.55, 0.50, 0.45, 1.05, 1.22),
    ("20382294", 0.50, 0.35, 0.48, 0.48, 1.18, 1.04),
    ("38007348", 0.45, 0.55, 0.55, 0.50, 1.04, 1.20),
]


def load(photo_dir: Path, photo_id: str) -> Image.Image:
    img = Image.open(photo_dir / f"{photo_id}.jpg").convert("RGB")
    img = ImageEnhance.Color(img).enhance(0.92)
    img = ImageEnhance.Contrast(img).enhance(1.06)
    return img


def crop(img: Image.Image, cx: float, cy: float, zoom: float) -> np.ndarray:
    """A W:H window centred at (cx, cy) in fractions, `zoom` times tighter than the widest fit."""
    iw, ih = img.size
    base_w = min(iw, ih * W / H)
    cw, ch = base_w / zoom, base_w / zoom * H / W
    left = min(max(cx * iw - cw / 2, 0), iw - cw)
    top = min(max(cy * ih - ch / 2, 0), ih - ch)
    window = img.crop((left, top, left + cw, top + ch)).resize((W, H), Image.Resampling.LANCZOS)
    return np.asarray(window, dtype=np.float32)


def ease(t: float) -> float:
    return t * t * (3 - 2 * t)


ys, xs = np.mgrid[0:H, 0:W].astype(np.float32)
# Edges fall off to black; warm grade lifts the wood and skin tones.
VIGNETTE = np.clip(1.15 - (((xs - W / 2) / W) ** 2 * 1.6 + ((ys - H / 2) / H) ** 2 * 1.9), 0.25, 1)[..., None]
WARM = np.array([1.06, 1.0, 0.9], dtype=np.float32)


def render(photo_dir: Path) -> list[np.ndarray]:
    images = {sid: load(photo_dir, sid) for sid, *_ in SHOTS}
    shot_frames = int(SHOT_SECONDS * FPS)
    fade_frames = int(FADE_SECONDS * FPS)
    total = shot_frames * len(SHOTS)

    def shot_frame(index: int, local: float) -> np.ndarray:
        sid, x0, y0, x1, y1, z0, z1 = SHOTS[index]
        # Moves run a little past the shot so crossfades blend two moving pictures.
        t = ease(min(max(local, 0.0), 1.0))
        return crop(images[sid], x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, z0 + (z1 - z0) * t)

    frames = []
    for f in range(total):
        index, within = divmod(f, shot_frames)
        span = shot_frames + fade_frames
        frame = shot_frame(index, within / span)
        # During the last fade_frames of a shot, crossfade into the next (wrapping to the first).
        if within >= shot_frames - fade_frames:
            mix = (within - (shot_frames - fade_frames)) / fade_frames
            nxt = (index + 1) % len(SHOTS)
            frame = frame * (1 - mix) + shot_frame(nxt, (within - shot_frames + fade_frames) / span - fade_frames / span) * mix
        frames.append(np.clip(frame * WARM * VIGNETTE, 0, 255).astype(np.uint8))
    return frames


def encode(frames: list[np.ndarray], out: Path, args: list[str]) -> None:
    cmd = [imageio_ffmpeg.get_ffmpeg_exe(), "-y", "-loglevel", "error", "-f", "rawvideo",
           "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-", *args, "-an", str(out)]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    for frame in frames:
        proc.stdin.write(frame.tobytes())
    proc.stdin.close()
    if proc.wait() != 0:
        raise SystemExit(f"ffmpeg failed for {out}")


photo_dir, out_dir = Path(sys.argv[1]), Path(sys.argv[2])
out_dir.mkdir(parents=True, exist_ok=True)
frames = render(photo_dir)
encode(frames, out_dir / "hero.webm", ["-c:v", "libvpx-vp9", "-b:v", "0", "-crf", "58", "-row-mt", "1",
                                       "-deadline", "good", "-cpu-used", "1", "-pix_fmt", "yuv420p",
                                       "-g", "180"])
encode(frames, out_dir / "hero.mp4", ["-c:v", "libx264", "-preset", "veryslow", "-crf", "42",
                                      "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-g", "180"])
Image.fromarray(frames[0]).save(out_dir / "hero-poster.webp", quality=50, method=6)
for name in ["hero.webm", "hero.mp4", "hero-poster.webp"]:
    print(f"{name}: {(out_dir / name).stat().st_size / 1024:.1f} KB")
