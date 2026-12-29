"""Verify the embedded examples and stage only the public Pages files."""

import argparse
import json
import os
import re
import shutil
import subprocess
import tempfile
import tomllib
from pathlib import Path
from zipfile import ZipFile, ZipInfo

root = Path(__file__).resolve().parents[1]
site = root / "site"
fonts = {
    "unbounded": "@fontsource-variable/unbounded/files/unbounded-latin-wght-normal.woff2",
    "geist": "@fontsource-variable/geist/files/geist-latin-wght-normal.woff2",
    "ibm-plex-mono": "@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff2",
}
example = site / "verify-email"


def check_examples():
    manifest = tomllib.loads((root / "Cargo.toml").read_text(encoding="utf-8"))
    tag = "v" + manifest["workspace"]["package"]["version"]
    if os.environ.get("GITHUB_REF_TYPE") == "tag" and os.environ["GITHUB_REF_NAME"] != tag:
        raise SystemExit(f"Expected the release tag {tag}")
    readme = (root / "README.md").read_text(encoding="utf-8")
    field = root / "crates/senuelo/examples/field.rs"
    if field.read_text(encoding="utf-8").strip() not in readme:
        raise SystemExit("Update the README field example")
    if f"git clone --branch {tag} " not in readme:
        raise SystemExit(f"Update installation instructions for {tag}")

    cases = json.loads((root / "vectors/v1.json").read_bytes())["cases"]
    public = json.loads((example / "src/email.json").read_bytes())
    if [case for case in cases if case["name"] == "email"] != [public]:
        raise SystemExit("The public email example must match the v1 fixture")
    print(f"Verified examples and installation tag {tag}")
    return tag


def public_bytes(path):
    if path.resolve() != path or not path.is_file():
        raise SystemExit(f"Expected a regular file at {path}")
    return path.read_bytes()


def check_bundle(output):
    # Keep the publication boundary independent of the build and copy steps.
    expected = {
        "ibm-plex-mono.woff2",
        "index.html",
        "licenses.txt",
        "read.svg",
        "open.svg",
        "senuelo.svg",
        "site.js",
        "unbounded.woff2",
        "geist.woff2",
        "style.css",
        "verify-email.zip",
        "write.svg",
    }
    staged = set()
    for path in output.iterdir():
        if path.is_symlink() or not path.is_file():
            raise SystemExit(f"Expected a regular file at {path}")
        staged.add(path.name)
    if staged != expected:
        raise SystemExit(f"Missing or unexpected public files: {sorted(staged ^ expected)}")

    sources = {
        "verify-email/Cargo.toml": example / "Cargo.toml",
        "verify-email/Cargo.lock": example / "Cargo.lock",
        "verify-email/src/main.rs": example / "src/main.rs",
        "verify-email/src/email.json": example / "src/email.json",
        "verify-email/LICENSE": root / "LICENSE",
    }
    with ZipFile(output / "verify-email.zip") as archive:
        if sorted(archive.namelist()) != sorted(sources):
            raise SystemExit("Missing, unexpected or duplicate file in verify-email.zip")
        for name, source in sources.items():
            if archive.read(name) != public_bytes(source):
                raise SystemExit(f"Download differs from source: {name}")


def stage(output):
    tag = check_examples()
    with tempfile.TemporaryDirectory() as tmp:
        build = Path(tmp).resolve()
        subprocess.run(["node", "build.mjs", build, tag], cwd=site, check=True)
        output.mkdir()
        for name in ("index.html", "site.js", "write.svg", "read.svg", "open.svg"):
            (output / name).write_bytes(public_bytes(build / name))
    for name in ("style.css", "senuelo.svg"):
        (output / name).write_bytes(public_bytes(site / name))
    notices = [public_bytes(site / "shadcn-LICENSE")]
    for package in (
        "react", "react-dom", "scheduler", "lucide-react",
        "@radix-ui/react-tabs", "@radix-ui/react-accordion", "@radix-ui/react-slot",
    ):
        license_text = public_bytes(site / "node_modules" / package / "LICENSE")
        if license_text not in notices:
            notices.append(license_text)
    for name, filename in fonts.items():
        source = site / "node_modules" / filename
        (output / (name + ".woff2")).write_bytes(public_bytes(source))
        notices.append(public_bytes(source.parents[1] / "LICENSE"))
    (output / "licenses.txt").write_bytes(b"\n\n".join(notices))
    # Use fixed ZIP metadata. Never include a directory recursively.
    with ZipFile(output / "verify-email.zip", "w") as archive:
        for name in ("Cargo.toml", "Cargo.lock", "src/main.rs", "src/email.json", "LICENSE"):
            source = (root if name == "LICENSE" else example) / name
            archive.writestr(ZipInfo("verify-email/" + name), public_bytes(source))

    check_bundle(output)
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
    if options.output and options.output.absolute() == site / "dist":
        # Only the ignored local preview can be rebuilt in place.
        preview = site / "dist"
        with tempfile.TemporaryDirectory() as work:
            generated = Path(work) / "public"
            stage(generated)
            preview.mkdir(exist_ok=True)
            if preview.is_symlink() or any(
                entry.is_symlink() or not entry.is_file() or not (generated / entry.name).is_file()
                for entry in preview.iterdir()
            ):
                raise SystemExit("Unexpected files in site/dist. Choose a fresh output path.")
            shutil.copytree(generated, preview, dirs_exist_ok=True)
    elif options.output:
        stage(options.output)
    else:
        with tempfile.TemporaryDirectory() as work:
            stage(Path(work) / "public")
