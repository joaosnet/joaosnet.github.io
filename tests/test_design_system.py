"""DESIGN.md, specs/brand/tokens.json and the CSS must state the same values."""

import colorsys
import json
import re
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
CSS = (ROOT / "assets/css/portfolio.css").read_text(encoding="utf-8")
DOC = (ROOT / "DESIGN.md").read_text(encoding="utf-8")
TOKENS = json.loads((ROOT / "specs/brand/tokens.json").read_text(encoding="utf-8"))
ACCENT = re.compile(r"hsl\(hue([+-]\d+)? (\d+)% (\d+)%\)")


def css_block(selector, containing):
    """Custom properties of the first `selector` rule that declares `containing`."""
    for body in re.findall(rf"^{re.escape(selector)} \{{(.*?)^\}}", CSS, re.M | re.S):
        found = dict(re.findall(r"^\s*(--[\w-]+):\s*(.+?);", body, re.M))
        if containing in found:
            return found
    raise AssertionError(f"{selector} with {containing} not found")


def css_accent(value):
    """Write `hsl(hue+68 85% 81%)` the way the stylesheet does."""
    match = ACCENT.fullmatch(value)
    if not match:
        return value
    offset, saturation, lightness = match.groups()
    hue = f"(var(--theme-hue) {offset[0]} {offset[1:]})" if offset else "var(--theme-hue)"
    return f"hsl(calc({hue} * 1deg), {saturation}%, {lightness}%)"


def scale_tokens():
    tokens = {f"--step-{k}": v for k, v in TOKENS["scale"]["steps"].items()}
    tokens |= {f"--space-{k}": v for k, v in TOKENS["space"].items()}
    tokens |= {f"--radius-{k}": v for k, v in TOKENS["radius"].items()}
    tokens |= {f"--dur-{k}": v for k, v in TOKENS["motion"]["duration"].items()}
    return tokens | {
        "--section-y": TOKENS["section-y"],
        "--target": TOKENS["target"],
        "--ease-out-expo": TOKENS["motion"]["ease-out-expo"],
    }


def doc_row(name):
    row = re.search(rf"^\| `{re.escape(name)}` \|(.+)\|$", DOC, re.M)
    assert row, f"{name} is missing from DESIGN.md"
    return re.findall(r"`([^`]+)`", row[1])


def test_scale_matches_css_and_design_md():
    css = css_block(":root", "--step-0")
    for name, value in scale_tokens().items():
        assert css[name] == value, name
        assert doc_row(name)[0] == value, name


def test_colours_match_css_and_design_md():
    dark, light = TOKENS["color"]["dark"], TOKENS["color"]["light"]
    assert dark.keys() == light.keys()
    themes = (dark, css_block(":root", "--bg")), (light, css_block(':root[data-theme="light"]', "--bg"))
    for name in dark:
        for values, css in themes:
            assert css[f"--{name}"] == css_accent(values[name]), name
        assert doc_row(f"--{name}")[:2] == [dark[name], light[name]], name


def rgb(value, hue):
    if match := ACCENT.fullmatch(value):
        offset, saturation, lightness = (int(part or 0) for part in match.groups())
        return colorsys.hls_to_rgb((hue + offset) % 360 / 360, lightness / 100, saturation / 100)
    digits = value.lstrip("#")
    digits = "".join(c * 2 for c in digits) if len(digits) == 3 else digits
    return tuple(int(digits[i : i + 2], 16) / 255 for i in (0, 2, 4))


def contrast(one, other):
    def luminance(color):
        linear = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in color]
        return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2]

    low, high = sorted((luminance(one), luminance(other)))
    return (high + 0.05) / (low + 0.05)


@pytest.mark.parametrize("theme", ["dark", "light"])
def test_text_passes_aa_at_every_palette_hue(theme):
    colors = TOKENS["color"][theme]
    pairs = [(ink, ground) for ink in ("text", "muted", "subtle") for ground in ("bg", "surface", "surface-2")]
    for ink, ground in pairs:
        assert contrast(rgb(colors[ink], 0), rgb(colors[ground], 0)) >= 4.5, (ink, ground)
    for hue in range(360):
        for ink in ("cyan", "violet", "mint"):
            for ground in ("bg", "surface", "surface-2"):
                assert contrast(rgb(colors[ink], hue), rgb(colors[ground], 0)) >= 4.5, (ink, ground, hue)
        assert contrast(rgb(colors["cyan"], hue), rgb(colors["on-accent"], 0)) >= 4.5, hue
