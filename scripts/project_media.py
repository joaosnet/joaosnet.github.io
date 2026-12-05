"""Light posters for project media.

Project cards and the featured stream paint a small static WebP first. The original file,
often an animated GIF or WebP of several megabytes, is requested only when a visitor asks
for motion. Posters live in ``assets/project-images/posters`` and are named after a digest of
the source bytes, so a changed source always gets a new poster and stale ones are removed.
"""

from __future__ import annotations

import hashlib
import re
from pathlib import Path

POSTER_WIDTH = 1040
RASTER_SUFFIXES = {".gif", ".png", ".webp", ".jpg", ".jpeg"}
# Frames inspected to choose a poster; recordings often open on an empty first frame.
FRAME_SAMPLES = 6
FRAME_SEEK_LIMIT = 150


def _best_frame(image):
    """Return the most detailed of a few frames spread across an animation."""
    total = getattr(image, "n_frames", 1)
    if total <= 1:
        return image.convert("RGB")
    span = min(total, FRAME_SEEK_LIMIT)
    indexes = sorted({round(step * (span - 1) / (FRAME_SAMPLES - 1)) for step in range(FRAME_SAMPLES)})
    best, best_score = None, -1.0
    for index in indexes:
        try:
            image.seek(index)
        except EOFError:
            break
        frame = image.convert("RGB")
        score = frame.resize((96, 60)).entropy()
        if score > best_score:
            best, best_score = frame, score
    return best if best is not None else image.convert("RGB")


def poster_for(source: Path, cache_dir: Path) -> dict | None:
    """Create (or reuse) the poster of a raster image.

    Returns ``{"file", "width", "height", "animated"}``, or ``None`` for vector images and
    for anything Pillow cannot read; callers then keep the original image.
    """
    if source.suffix.lower() not in RASTER_SUFFIXES or not source.is_file() or source.is_symlink():
        return None
    try:
        from PIL import Image

        digest = hashlib.sha256(source.read_bytes()).hexdigest()[:10]
        target = cache_dir / f"{source.stem}.{digest}.webp"
        with Image.open(source) as image:
            animated = bool(getattr(image, "is_animated", False))
            if not target.exists():
                frame = _best_frame(image)
                if frame.width > POSTER_WIDTH:
                    height = max(1, round(frame.height * POSTER_WIDTH / frame.width))
                    frame = frame.resize((POSTER_WIDTH, height), Image.Resampling.LANCZOS)
                cache_dir.mkdir(parents=True, exist_ok=True)
                stale = re.compile(re.escape(source.stem) + r"\.[0-9a-f]{10}\.webp")
                for old in cache_dir.iterdir():
                    if stale.fullmatch(old.name):
                        old.unlink()
                frame.save(target, format="WEBP", quality=80, method=6)
        with Image.open(target) as poster:
            width, height = poster.size
    except Exception:
        # A broken or unsupported image must never break the build.
        return None
    return {"file": target.name, "width": width, "height": height, "animated": animated}
