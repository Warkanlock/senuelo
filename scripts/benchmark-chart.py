"""Render the seal and open measurements as a standalone SVG."""

import argparse
import csv
from decimal import Decimal, InvalidOperation
from pathlib import Path
from statistics import median

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "site" / "measurements.csv"
CHART = ROOT / "site" / "comparison.svg"
PROFILES = {
    "senuelo": ("Señuelo", "4 padded slots"),
    "rustcrypto": ("RustCrypto", "XChaCha20-Poly1305"),
    "ring": ("ring", "AES-256-GCM"),
}
OPERATIONS = {"seal": "#086d59", "open": "#ac501e"}


def measurements():
    samples = {(p, op): {i: {} for i in range(1, 6)} for p in PROFILES for op in OPERATIONS}
    with SOURCE.open(encoding="utf-8", newline="") as source:
        rows = csv.reader(source, strict=True)
        if next(rows, []) != ["run", "batch", "profile", "operation", "ns_per_op"]:
            raise SystemExit("Expected CSV header run,batch,profile,operation,ns_per_op")
        for row in rows:
            location = f"{SOURCE.name} line {rows.line_num}"
            if len(row) != 5:
                raise SystemExit(f"{location} needs five columns")
            run, batch, profile, operation, duration = row
            try:
                run, batch = int(run), int(batch)
                ns = Decimal(duration)
            except (ValueError, InvalidOperation):
                raise SystemExit(f"{location} has an invalid run, batch, or time")
            if not ns.is_finite() or ns <= 0:
                raise SystemExit(f"{location} needs a positive finite time")
            if (profile, operation) not in samples:
                raise SystemExit(f"{location} has an unknown profile or operation")
            if run not in range(1, 6):
                raise SystemExit(f"{location} has an invalid run number")
            group = samples[profile, operation][run]
            if batch in group:
                raise SystemExit(f"{location} repeats batch {batch} for {profile} {operation}")
            group[batch] = ns

    times = {}
    for (profile, operation), runs in samples.items():
        for number, group in runs.items():
            if group.keys() != set(range(1, 21)):
                raise SystemExit(f"Expected 20 batches for {profile} {operation} in run {number}")
        times[profile, operation] = median(median(row.values()) for row in runs.values()) / 1000
    return times


def render(times):
    caption = "19-byte input · Median of five runs · Lower is faster"
    description = [caption + "."]
    peak = max(times.values())
    # Leave space beyond the longest bar for the time and its unit.
    plot_width = 324 - 14 * max(0, len(f"{peak:.2f}") - 5)
    if plot_width <= 0:
        raise SystemExit("Time labels exceed the width of the chart")
    bars = []
    for index, (profile, (name, subtitle)) in enumerate(PROFILES.items()):
        y = 126 + 116 * index
        bars.extend([
            f'  <path d="M24 {y - 30}H536" stroke="#cbd7d4"/>',
            f'  <text x="24" y="{y}" font-size="24" font-weight="700">{name}</text>',
            f'  <text x="536" y="{y}" text-anchor="end" fill="#48616b">{subtitle}</text>',
            f'  <path d="M90 {y + 17}v59" stroke="#94aba8"/>',
        ])
        for offset, (operation, color) in enumerate(OPERATIONS.items()):
            value = times[profile, operation]
            width = plot_width * value / peak
            center = y + 31 + offset * 31
            bars.extend([
                f'  <text x="24" y="{center + 7}">{operation.title()}</text>',
                f'  <rect x="90" y="{center - 10}" width="{width:.3f}" height="20" fill="{color}"/>',
                f'  <text x="{102 + width:.3f}" y="{center + 7}" font-weight="700">{value:.2f} µs</text>',
            ])
            description.append(f"{name} {operation} took {value:.2f} microseconds.")

    return "\n".join([
        '<svg xmlns="http://www.w3.org/2000/svg" width="560" height="452" viewBox="0 0 560 452"',
        '     role="img" aria-labelledby="title" aria-describedby="description" fill="#102939"',
        '     font-family="Arial, sans-serif" font-size="20">',
        '  <title id="title">Time per field operation in microseconds</title>',
        f'  <desc id="description">{" ".join(description)}</desc>',
        '  <rect width="560" height="452" rx="14" fill="#faf9f4"/>',
        '  <text x="24" y="43" font-size="30" font-weight="700">Time per field operation</text>',
        f'  <text x="24" y="74" fill="#48616b">{caption}</text>',
        *bars,
        '</svg>',
        '',
    ])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Fail if the chart is missing or stale")
    options = parser.parse_args()
    try:
        chart = render(measurements()).encode("utf-8")
        if options.check:
            if not CHART.is_file() or CHART.read_bytes() != chart:
                raise SystemExit("Run python3 scripts/benchmark-chart.py to refresh site/comparison.svg")
        else:
            CHART.write_bytes(chart)
    except (OSError, csv.Error, ArithmeticError) as error:
        raise SystemExit(str(error))


if __name__ == "__main__":
    main()
