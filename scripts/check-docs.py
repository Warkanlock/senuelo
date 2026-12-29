"""Verify the embedded examples and stage only the public Pages files."""

import argparse
from html import unescape
import json
import os
from pathlib import Path
import re
import tempfile
import tomllib
from zipfile import ZipFile, ZipInfo

root = Path(__file__).resolve().parents[1]
site = root / "site"
assets = (
    "index.html", "site.js", "style.css", "senuelo.svg",
    "comparison.svg", "capabilities.svg", "measurements.csv",
)
example = site / "verify-email"


def check_examples():
    manifest = tomllib.loads((root / "Cargo.toml").read_text(encoding="utf-8"))
    tag = "v" + manifest["workspace"]["package"]["version"]
    if os.environ.get("GITHUB_REF_TYPE") == "tag" and os.environ["GITHUB_REF_NAME"] != tag:
        raise SystemExit(f"Expected the release tag {tag}")
    page = (site / "index.html").read_text(encoding="utf-8")
    readme = (root / "README.md").read_text(encoding="utf-8")
    for text, path in ((unescape(page), "senuelo-sqlite/examples/quickstart.rs"),
                       (readme, "senuelo/examples/field.rs")):
        source = (root / "crates" / path).read_text(encoding="utf-8").strip()
        if source not in text:
            raise SystemExit(f"Update the embedded copy of {path}")
        if f"git clone --branch {tag} " not in text:
            raise SystemExit(f"Update installation instructions for {tag}")

    cases = json.loads((root / "vectors/v1.json").read_bytes())["cases"]
    public = json.loads((example / "src/email.json").read_bytes())
    if [case for case in cases if case["name"] == "email"] != [public]:
        raise SystemExit("The public email example must match the v1 fixture")
    ranges = re.findall(r"(Nonce|Ciphertext|Tag) <b>(\d+) to (\d+)</b>", page)
    offset = 4  # v1 header
    expected = []
    for _ in range(4):
        for name, size in (("Nonce", 24), ("Ciphertext", 256), ("Tag", 16)):
            expected.append((name, str(offset), str(offset + size - 1)))
            offset += size
    if ranges != expected or offset != len(bytes.fromhex(public["record"])):
        raise SystemExit("The slot diagram must cover the v1 record in byte order")
    print(f"Verified examples and installation tag {tag}")


def public_bytes(path):
    if path.resolve() != path or not path.is_file():
        raise SystemExit(f"Expected a regular file at {path}")
    return path.read_bytes()


def stage(output):
    output.mkdir()
    for name in assets:
        (output / name).write_bytes(public_bytes(site / name))
    # Use fixed ZIP metadata. Never include a directory recursively.
    with ZipFile(output / "verify-email.zip", "w") as archive:
        for name in ("Cargo.toml", "Cargo.lock", "src/main.rs", "src/email.json", "LICENSE"):
            source = (root if name == "LICENSE" else example) / name
            archive.writestr(ZipInfo("verify-email/" + name), public_bytes(source))

    page = (output / "index.html").read_text(encoding="utf-8")
    for target in re.findall(r'(?:href|src)="([^"]+)"', page):
        if target.startswith("#"):
            if page.count(f'id="{target[1:]}"') != 1:
                raise SystemExit(f"Missing or duplicate anchor {target}")
        elif not target.startswith("https://") and not (output / target).is_file():
            raise SystemExit(f"Missing site file {target}")
    print("Verified local links and the public download")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, help="Write public files to a new directory")
    options = parser.parse_args()
    check_examples()
    if options.output:
        stage(options.output)
    else:
        with tempfile.TemporaryDirectory() as work:
            stage(Path(work) / "public")
