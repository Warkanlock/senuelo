"""Check the language-independent v1 files and optionally build an offline ZIP."""

import argparse
import json
import posixpath
import re
from pathlib import Path
from zipfile import ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
SOURCES = (
    "protocol/README.md",
    "SPEC.md",
    "vectors/v1.json",
    "docs/threat-model.md",
    "docs/prior-art.md",
    "LICENSE",
)


def kit_files():
    files = {}
    for name in SOURCES:
        path = ROOT / name
        if path.resolve() != path or not path.is_file() or not path.stat().st_size:
            raise SystemExit(f"Expected a nonempty regular file at {path}")
        data = path.read_bytes()
        if name == "protocol/README.md":
            name = "README.md"
            data = data.replace(b"](../", b"](")
        elif name == "docs/threat-model.md":
            # The adapter tests live in the source repository only.
            data = re.sub(rb"\[([^\]]+)\]\(\.\./(crates/[^)]+)\)", rb"\1 (`\2`)", data)
        files[name] = data
    return files


def check_links(files):
    for name, data in files.items():
        if not name.endswith(".md"):
            continue
        for link in re.findall(r"\]\(([^)]+)\)", data.decode()):
            if link.startswith(("https://", "http://")):
                continue
            path, _, anchor = link.partition("#")
            target = (
                posixpath.normpath(posixpath.join(posixpath.dirname(name), path))
                if path
                else name
            )
            if target not in files:
                raise SystemExit(f"{name} links outside the kit: {link}")
            if anchor:
                headings = re.findall(
                    r"^#+ (.+)$", files[target].decode(), re.MULTILINE
                )
                if anchor not in {
                    re.sub(r"[^\w -]", "", h.lower()).replace(" ", "-")
                    for h in headings
                }:
                    raise SystemExit(f"{name} links to a missing section: {link}")


def check_vectors(data):
    vectors = json.loads(data)
    cases = vectors["cases"]
    if vectors["version"] != 1 or not vectors["reject"]:
        raise SystemExit("Expected v1 fixtures and rejection tests")
    if {case["position_byte"] & 3 for case in cases} != {0, 1, 2, 3}:
        raise SystemExit("The v1 fixtures must cover all four positions")
    for case in cases:
        record = bytes.fromhex(case["record"])
        if (
            len(record) != 1188
            or not record.startswith(b"SNL\x01")
            or len(bytes.fromhex(case["token"])) != 32
            or case["nonces"] != [record[i : i + 24].hex() for i in range(4, 1188, 296)]
        ):
            raise SystemExit(f"Invalid v1 fixture layout: {case['name']}")
    print(f"Checked {len(cases)} v1 fixture layouts and local Markdown links")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--output", type=Path, help="Write the checked kit to a .zip file"
    )
    output = parser.parse_args().output
    files = kit_files()
    check_links(files)
    check_vectors(files["vectors/v1.json"])
    if output:
        if output.suffix != ".zip" or output.is_symlink():
            parser.error("--output must name a .zip file")
        output.parent.mkdir(parents=True, exist_ok=True)
        with ZipFile(output, "w") as archive:
            for name, data in files.items():
                entry = ZipInfo(f"senuelo-v1/{name}")
                entry.create_system = 3
                entry.external_attr = 0o100644 << 16
                archive.writestr(entry, data)
        print(f"Wrote {output}")


if __name__ == "__main__":
    main()
