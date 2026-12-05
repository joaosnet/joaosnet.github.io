"""Posters of project media. Synthetic images only: no network and no repository assets."""

import re

from PIL import Image

from scripts import project_media as media


def _detail(size, turn=0):
    """A picture with visible detail (a gradient), optionally rotated to make frames differ."""
    return Image.linear_gradient("L").rotate(90 * turn).resize(size).convert("RGB")


def _animation(path, size=(1600, 900)):
    """A recording that opens on empty frames, like most screen captures."""
    blank = Image.new("RGB", size, "white")
    frames = [blank, blank.copy(), _detail(size), _detail(size, 1), _detail(size, 2)]
    frames[0].save(path, save_all=True, append_images=frames[1:], duration=80, loop=0)
    return path


def test_animation_gets_a_light_static_poster_from_a_detailed_frame(tmp_path):
    source = _animation(tmp_path / "demo.gif")
    cache = tmp_path / "posters"

    poster = media.poster_for(source, cache)

    assert poster["animated"] is True
    assert re.fullmatch(r"demo\.[0-9a-f]{10}\.webp", poster["file"])
    assert (poster["width"], poster["height"]) == (media.POSTER_WIDTH, 585)
    with Image.open(cache / poster["file"]) as image:
        assert image.format == "WEBP"
        assert getattr(image, "n_frames", 1) == 1
        assert image.size == (poster["width"], poster["height"])
        # The empty opening frames were skipped: the poster shows the detailed one.
        low, high = image.convert("L").getextrema()
        assert high - low > 150
    assert (cache / poster["file"]).stat().st_size < source.stat().st_size


def test_poster_is_reused_until_the_source_changes(tmp_path):
    source = _animation(tmp_path / "demo.gif")
    cache = tmp_path / "posters"
    first = media.poster_for(source, cache)
    written = (cache / first["file"]).stat().st_mtime_ns
    # A poster of another image whose name merely starts the same way must survive.
    neighbour = cache / "demo_extra.0123456789.webp"
    neighbour.write_bytes(b"other")

    assert media.poster_for(source, cache) == first
    assert (cache / first["file"]).stat().st_mtime_ns == written

    _detail((800, 600)).save(source, format="GIF")
    second = media.poster_for(source, cache)

    assert second["file"] != first["file"]
    assert second["animated"] is False
    assert sorted(path.name for path in cache.iterdir()) == sorted([second["file"], neighbour.name])


def test_small_static_image_keeps_its_size(tmp_path):
    source = tmp_path / "banner.png"
    _detail((400, 300)).save(source)

    poster = media.poster_for(source, tmp_path / "posters")

    assert poster == {"file": poster["file"], "width": 400, "height": 300, "animated": False}


def test_images_without_a_poster_keep_the_original(tmp_path):
    cache = tmp_path / "posters"
    vector = tmp_path / "banner.svg"
    vector.write_text("<svg xmlns='http://www.w3.org/2000/svg'/>", encoding="utf-8")
    broken = tmp_path / "broken.gif"
    broken.write_bytes(b"not an image")

    assert media.poster_for(vector, cache) is None
    assert media.poster_for(tmp_path / "missing.gif", cache) is None
    # A broken file never breaks the build and leaves nothing behind.
    assert media.poster_for(broken, cache) is None
    assert not cache.exists() or not list(cache.iterdir())
