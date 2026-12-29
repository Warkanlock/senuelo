# /// script
# requires-python = ">=3.11"
# dependencies = ["pillow==13.0.0", "fonttools==4.69.1", "brotli==1.2.1"]
# ///
"""Run `npm ci --prefix site` for the fonts, then `uv run scripts/field-flow.py`."""

import json
from functools import cache
from io import BytesIO
from itertools import pairwise
from pathlib import Path

from fontTools.ttLib.woff2 import decompress
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
VECTORS = json.loads((ROOT / "vectors/v1.json").read_text())
EMAIL = next(case for case in VECTORS["cases"] if case["name"] == "email")
VALUE = bytes.fromhex(EMAIL["value"]).decode()
RECORD = bytes.fromhex(EMAIL["record"])
FONTS = ROOT / "site/node_modules"
MONO = FONTS / "@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff2"
SANS = FONTS / "@fontsource-variable/space-grotesk/files/space-grotesk-latin-wght-normal.woff2"
BOLD = 630
BG, INK, MUTED, RULE = "#f8f9fc", "#14192e", "#525973", "#cdd2e4"
BLUE, GREEN, MINT = "#4843cb", "#087566", "#d6f5ec"
SCALE = 4
RELEASE = 137


def scale(*points):
    return tuple(round(p * SCALE) for p in points)


@cache
def font(face, size):
    data = BytesIO()
    decompress(MONO if face == MONO else SANS, data)
    data.seek(0)
    result = ImageFont.truetype(data, SCALE * size)
    if face != MONO:
        result.set_variation_by_axes([face])
    return result


def frame(t):
    page = Image.new("RGB", scale(760, 376), BG)
    pen = ImageDraw.Draw(page)

    def text(x, y, label, size=15, face=BOLD, color=INK, anchor="mm"):
        pen.text(scale(x, y), label, color, font(face, size), anchor=anchor)

    def box(x, y, w, h, r, color, edge=None, weight=1):
        pen.rounded_rectangle(scale(x, y, x + w, y + h), r * SCALE, color, edge, round(weight * SCALE))

    def line(color, *points, width=2):
        pen.line(scale(*points), color, round(width * SCALE), joint="curve")

    def dot(x, y, r, color):
        pen.ellipse(scale(x - r, y - r, x + r, y + r), color)

    def wire(points, start, end, color=BLUE):
        # Each path consists of horizontal and vertical segments.
        path = list(zip(points[::2], points[1::2]))
        line("#a6abc8", *points, width=1.5)
        x, y = path[-1]
        dx, dy = x - path[-2][0], y - path[-2][1]
        dx, dy = dx / max(1, abs(dx)), dy / max(1, abs(dy))
        line(
            color,
            x - 6 * dx + 5 * dy,
            y - 6 * dy - 5 * dx,
            x,
            y,
            x - 6 * dx - 5 * dy,
            y - 6 * dy + 5 * dx,
        )
        if start <= t < end:
            segments = [(x1, y1, x2 - x1, y2 - y1) for (x1, y1), (x2, y2) in pairwise(path)]
            progress = (t - start) / (end - start)
            distance = progress**2 * (3 - 2 * progress) * sum(abs(a) + abs(b) for _, _, a, b in segments)
            for x, y, a, b in segments:
                length = abs(a) + abs(b)
                f = min(1, distance / length)
                line(color, x, y, x + f * a, y + f * b, width=2.5)
                if distance <= length:
                    dot(x + f * a, y + f * b, 4, color)
                    break
                distance -= length

    def key(x, y, color):
        dot(x, y, 6, color)
        dot(x, y, 3.7, BG)
        line(color, x + 5, y, x + 19, y, x + 19, y + 5, width=2.5)
        line(color, x + 14, y, x + 14, y + 4, width=2.5)
        text(x + 29, y, "Key + context", 15, BOLD, INK, "lm")

    def envelope(x, y, color):
        box(x - 11, y - 8, 22, 16, 3, None, color, 2)
        line(color, x - 10, y - 6, x, y + 1, x + 10, y - 6)

    # The write fans out into two separately stored objects.
    envelope(36, 41, BLUE)
    text(59, 41, VALUE, 17, BOLD, INK, "lm")
    text(280, 41, "+ 3 decoys", 15, BOLD, BLUE)
    key(596, 41, BLUE)
    wire((334, 41, 376, 41), 1, 11)
    wire((574, 41, 502, 41), 1, 11)
    box(386, 20, 106, 42, 10, BLUE if t < 11 or t > 31 else "#3029a9")
    box(406, 30, 11, 17, 6, None, "white", 2)
    box(403, 38, 17, 14, 3, "white")
    dot(411.5, 44.5, 1.6, BLUE)
    text(452, 40, "seal", 18, MONO, "white")
    line(BLUE if 17 <= t < 42 else "#a6abc8", 439, 62, 439, 79, width=1.5)
    for center in (154, 522):
        wire((439, 79, center, 79, center, 98), 17, 42)

    for x, w, split, name in ((24, 261, 87, "customers"), (307, 429, 464, "senuelo_records")):
        edge = BLUE if 42 <= t < 52 else RULE
        box(x, 106, w, 135, 10, "white", edge, 1.5)
        box(x + 18, 119, 16, 14, 2, "white", BLUE, 1.7)
        line(BLUE, x + 18, 124, x + 34, 124, width=1.7)
        line(BLUE, x + 24, 124, x + 24, 133, width=1.7)
        text(x + 45, 125, name, 16, MONO, INK, "lm")
        line(RULE, x, 146, x + w, 146, width=1)
        line(RULE, split, 146, split, 241, width=1)

    for x, label in ((56, "id"), (186, "email_ref"), (386, "token"), (600, "record")):
        text(x, 165, label, 14, MONO, MUTED)
    text(56, 194, "42", 18, MONO)
    for x, field, desc in ((186, "code", "32-byte code word"), (386, "token", "32 bytes")):
        if (field == "code" and 52 <= t <= 62) or (field == "token" and 84 <= t <= 96):
            box(x - 61, 179, 122, 31, 5, MINT)
        text(x, 193, EMAIL[field][:8] + "…", 17, MONO)
        text(x, 222, desc, 14, 540, MUTED)

    # The dots show the first 40 ciphertext bits of each public fixture slot.
    checked = t >= 125
    for i in range(4):
        x = 484 + 60 * i
        box(x, 179, 52, 31, 5, GREEN if checked else BLUE)
        if checked:
            line("white", x + 18, 194, x + 24, 200, x + 35, 188, width=2.7)
        else:
            offset = 4 + i * 296 + 24
            bits = int.from_bytes(RECORD[offset : offset + 5])
            for j in range(40):
                color = "#ebeaff" if bits & (1 << j) else "#7873db"
                dot(x + 8 + 4 * (j % 10), 187 + 5 * (j // 10), 1.3, color)
    text(600, 222, "1,188 bytes", 14, 540, MUTED)

    # The read combines the reference with the key and context before lookup.
    key(31, 282, GREEN)
    wire((186, 241, 186, 268), 52, 60, GREEN)
    dot(186, 282, 10, GREEN)
    line("white", 181, 282, 191, 282)
    line("white", 186, 277, 186, 287)
    wire((196, 282, 386, 282, 386, 248), 61, 84, GREEN)
    box(221, 266, 119, 32, 6, MINT if 65 <= t <= 75 else BG)
    text(280, 282, "Derive token", color=GREEN)
    wire((600, 241, 600, 338, 280, 338), 96, RELEASE, GREEN)
    box(534, 266, 132, 32, 6, MINT if 96 <= t <= 106 else BG)
    text(600, 282, "Read by token", color=GREEN)
    box(351, 322, 163, 32, 6, MINT if 114 <= t <= 127 else BG)
    text(432, 338, "Verify all four slots", color=GREEN)
    if t >= RELEASE:
        box(24, 316, 245, 44, 10, MINT, GREEN)
        dot(49, 338, 10, GREEN)
        line("white", 44, 338, 48, 342, 54, 334)
    else:
        box(24, 316, 245, 44, 10, "white", RULE)
        envelope(49, 338, MUTED)
    text(162, 338, VALUE, 17, BOLD, GREEN if t >= RELEASE else INK)
    return page.resize((1520, 752), Image.Resampling.LANCZOS)


if __name__ == "__main__":
    # Share one palette across the loop to avoid color changes in static regions.
    sample = frame(0)
    sample.paste(frame(RELEASE).crop((0, 500, 1520, 752)), (0, 500))
    palette = sample.quantize(192)
    frames = [frame(t).quantize(palette=palette, dither=Image.Dither.NONE) for t in range(RELEASE + 1)]
    frames[0].save(
        ROOT / "docs/assets/field-flow.gif",
        save_all=True,
        append_images=frames[1:],
        duration=[850] + [50] * (RELEASE - 1) + [1700],
        loop=0,
    )
