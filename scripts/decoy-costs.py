"""Validate the count sweep and derive the site's data and both reference tables."""

import argparse
import csv
import json
from pathlib import Path
from statistics import median

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "site/decoy-counts.csv"
TABLES = {
    ROOT / "SPEC.md": "### 10.7 Measured costs",
    ROOT / "docs/benchmarks.md": "## Decoy counts",
}
PROFILES = [(1, 3), *((2, 2**i - 1) for i in range(1, 9))]
RUNS = 9
BATCHES = len(PROFILES)
OPERATIONS = 128
HEADER = ["run", "batch", "version", "decoys", "record_bytes", "operations", "seal_ns", "open_ns"]


def summarize(samples):
    """Use run medians of batch means. All batches have the same length."""
    def micros(ns):
        return f"{ns / (1000 * OPERATIONS):.2f}"

    times = [median(group) for group in samples]
    return {"median": micros(median(times)), "low": micros(min(times)), "high": micros(max(times))}


def measurements(path):
    samples = {(v, d): [[] for _ in range(RUNS)] for v, d in PROFILES}
    profiles = PROFILES.copy()
    with path.open(encoding="utf-8", newline="") as source:
        rows = csv.reader(source, strict=True)
        if next(rows, []) != HEADER:
            raise SystemExit(f"{path} requires {','.join(HEADER)}")
        for run in range(1, RUNS + 1):
            profiles = profiles[1:] + profiles[:1]  # Warm-up, excluded from the CSV.
            for batch in range(1, BATCHES + 1):
                for version, count in profiles:
                    expected = [run, batch, version, count, record_bytes(version, count), OPERATIONS]
                    row = next(rows, [])
                    if row[:6] != list(map(str, expected)) or len(row) != len(HEADER):
                        raise SystemExit(f"{path} line {rows.line_num} expected {expected} and two times")
                    if not all(time.isdecimal() and 0 < int(time) < 2**64 for time in row[6:]):
                        raise SystemExit(f"{path} line {rows.line_num} needs positive nanoseconds")
                    samples[version, count][run - 1].append(tuple(map(int, row[6:])))
                profiles = profiles[1:] + profiles[:1]
        if next(rows, None) is not None:
            raise SystemExit(f"{path} has extra measurements")

    return [
        {
            "version": v,
            "decoys": d,
            "record": record_bytes(v, d),
            "seal": summarize([[write for write, _ in group] for group in runs]),
            "open": summarize([[read for _, read in group] for group in runs]),
        }
        for (v, d), runs in samples.items()
    ]


def record_bytes(version, count):
    return (4 if version == 1 else 5) + (count + 1) * 296


def markdown(results):
    def timing(data):
        return f"{data['median']} ({data['low']} to {data['high']})"

    lines = [
        "| Format | Decoys | Record (B) | Stored (B) | Seal (µs) | Open (µs) |",
        "| --- | ---: | ---: | ---: | ---: | ---: |",
    ]
    for row in results:
        size = row["record"]
        lines.append(
            f"| v{row['version']} | {row['decoys']} | {size:,} | {size + 64:,} "
            f"| {timing(row['seal'])} | {timing(row['open'])} |"
        )
    return "\n".join(lines)


def sync(path, heading, table, write):
    text = path.read_text(encoding="utf-8")
    section = text.partition("\n" + heading + "\n")[2].split("\n#", 1)[0]
    start = section.find("\n|")
    if start == -1:
        raise SystemExit(f"Missing table in {path} under {heading}")
    previous = section[start + 1:].split("\n\n", 1)[0].rstrip()
    if previous == table:
        return
    if not write:
        raise SystemExit(f"Stale data in {path}. Run python3 scripts/decoy-costs.py --write")
    if not all(line.startswith("|") for line in previous.splitlines()) or text.count(previous) != 1:
        raise SystemExit(f"Ambiguous table in {path}")
    path.write_text(text.replace(previous, table), encoding="utf-8")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--report", type=Path, help="Summarize a fresh run without editing files")
    mode.add_argument("--json", action="store_true", help="Check the tables and emit site data")
    mode.add_argument("--check", action="store_true", help="Check the CSV and both tables")
    mode.add_argument("--write", action="store_true", help="Replace both tables from the CSV")
    options = parser.parse_args()
    results = measurements(options.report or SOURCE)
    table = markdown(results)
    if options.report:
        print("### Decoy counts\n\nMedian and range of nine run medians. Stored bytes include the reference and token.\n")
        print(table + "\n")
        return
    for path, heading in TABLES.items():
        sync(path, heading, table, options.write)
    if options.json:
        print(json.dumps(results))


if __name__ == "__main__":
    main()
