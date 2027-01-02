"""Verify the embedded examples and stage only the public Pages files."""

import argparse
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import tomllib
from pathlib import Path
from zipfile import ZipFile, ZipInfo

root = Path(__file__).resolve().parents[1]
site = root / "site"
fonts = {
    "manrope": "@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2",
    "geist-mono": "@fontsource-variable/geist-mono/files/geist-mono-latin-wght-normal.woff2",
}
example = site / "verify-email"
previous_cards = ("share-106ffe339e7c3aa4.png", "share-0a7d4891c4921a03.png")
address = "https://blog.ignaciobrasca.com/senuelo/"
guide_pages = (
    "javascript.html", "postgresql-permissions.html", "branch-keys.html",
    "separate-databases.html", "recover-a-key.html", "faq.html",
)


def check_examples():
    manifest = tomllib.loads((root / "Cargo.toml").read_text(encoding="utf-8"))
    tag = "v" + manifest["workspace"]["package"]["version"]
    cli = tomllib.loads((root / "cmd/senuelo/Cargo.toml").read_text(encoding="utf-8"))
    cli_tag = "cli-v" + cli["package"]["version"]
    if os.environ.get("GITHUB_REF_TYPE") == "tag" and os.environ["GITHUB_REF_NAME"] not in (tag, cli_tag):
        raise SystemExit(f"Expected the release tag {tag} or {cli_tag}")
    readme = (root / "README.md").read_text(encoding="utf-8")
    if f"gh release download {cli_tag} " not in readme:
        raise SystemExit(f"Update the CLI installation instructions for {cli_tag}")
    field = root / "crates/senuelo/examples/field.rs"
    guide = "crates/senuelo/README.md"
    if f"]({guide}#verify-a-packed-v2-billing-email)" not in readme:
        raise SystemExit("Restore the README link to the Rust field example")
    block = "```rust\n" + field.read_text(encoding="utf-8") + "```"
    if block not in (root / guide).read_text(encoding="utf-8"):
        raise SystemExit(f"Update the field example in {guide}")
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


def card_name(image):
    return f"share-{hashlib.sha256(image).hexdigest()[:16]}.png"


def check_bundle(output):
    # Keep the publication boundary independent of the build and copy steps.
    expected = {
        "manrope.woff2",
        "geist-mono.woff2",
        "index.html",
        "home.js",
        "home.css",
        "lab.html",
        "lab.js",
        "lab.css",
        "explorer.html",
        "storage.html",
        "guides.html",
        *guide_pages,
        "sitemap.xml",
        "guides.js",
        "guides.css",
        "senuelo.mjs",
        "example.mjs",
        "phone.mjs",
        "workflow.mjs",
        "branches.mjs",
        "lookup.mjs",
        "configurable.mjs",
        "rows.mjs",
        "404.html",
        "share.png",
        *previous_cards,
        card_name(public_bytes(site / "share.png")),
        "locations.svg",
        "licenses.txt",
        "read.svg",
        "open.svg",
        "senuelo.svg",
        "style.css",
        "verify-email.zip",
        "write.svg",
        "spec/index.html",
        "spec/reader.css",
        "spec/reader.js",
        "spec/v1.json",
        "spec/v2.json",
        "spec/rows-v2.json",
        "spec/recovery.json",
        "spec/senuelo-spec.zip",
        "spec/senuelo-v1.zip",
    }
    staged = set()
    for path in output.rglob("*"):
        if path == output / "spec" and path.is_dir() and not path.is_symlink():
            continue
        if path.is_symlink() or not path.is_file():
            raise SystemExit(f"Expected a regular file at {path}")
        staged.add(path.relative_to(output).as_posix())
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


def reference(output, build):
    manual = output / "spec"
    manual.mkdir()
    archive = manual / "senuelo-spec.zip"
    # Old integrations expect the original download path and ZIP root.
    for destination in (archive, manual / "senuelo-v1.zip"):
        subprocess.run(
            [sys.executable, root / "scripts/check-protocol.py", "--output", destination],
            check=True,
        )

    # Feed the renderer the same bytes as the download. Do not copy a tree
    # from the checkout to Pages.
    names = ("README.md", "SPEC.md", "vectors/v1.json", "vectors/v2.json",
             "vectors/rows-v2.json", "vectors/recovery.json",
             "protocol/recovery.md", "docs/implementation-guide.md",
             "docs/threat-model.md", "docs/prior-art.md", "LICENSE")
    with ZipFile(archive) as kit:
        approved = ["senuelo-spec/" + name for name in names]
        if sorted(kit.namelist()) != sorted(approved):
            raise SystemExit("Unexpected protocol archive contents")
        for name in approved:
            kit.extract(name, build)
    source = build / "senuelo-spec"
    for name in ("v1.json", "v2.json", "rows-v2.json", "recovery.json"):
        (manual / name).write_bytes(public_bytes(source / "vectors" / name))
    subprocess.run(["node", "spec/render.mjs", source, manual], cwd=site, check=True)
    (manual / "reader.css").write_bytes(public_bytes(site / "spec/reader.css"))
    (manual / "reader.js").write_bytes(
        public_bytes(site / "src/https.js") + b"\n" + public_bytes(site / "spec/reader.js")
    )


def check_pages(output):
    pages = {path: path.read_text(encoding="utf-8") for path in output.rglob("*.html")}
    for path, html in pages.items():
        ids = re.findall(r' id="([^"]+)"', html)
        base = re.search(r'<base href="([^"]+)">', html)
        icons = re.findall(r'<use href="#([^"]+)"', html)
        if len(ids) != len(set(ids)):
            raise SystemExit(f"Duplicate anchor in {path.name}")
        for link in re.findall(r'(?:href|src)="([^"]+)"', html):
            if link.startswith("https://") or link == "/datathor/":
                continue
            relative, _, anchor = link.partition("#")
            # The skip link moves focus without following its address.
            if not relative and base and anchor not in ("main", *icons):
                relative = base[1]
            relative = re.sub(r"\?v=[0-9a-f]{16}$", "", relative)
            target = (path.parent / relative).resolve() if relative else path
            if target.is_dir():
                target = target / "index.html"
            if not target.is_relative_to(output) or not target.is_file():
                raise SystemExit(f"Missing or external site file {link}")
            if anchor and f'id="{anchor}"' not in pages.get(target, ""):
                raise SystemExit(f"Missing anchor {link} in {path.name}")

    # Search engines should learn about every page that names itself as canonical.
    listed = re.findall(r"<loc>([^<]+)</loc>", (output / "sitemap.xml").read_text(encoding="utf-8"))
    indexed = []
    for path, html in pages.items():
        if 'name="robots" content="noindex"' in html:
            continue
        canonical = address + path.relative_to(output).as_posix().removesuffix("index.html")
        if f'<link rel="canonical" href="{canonical}">' not in html:
            raise SystemExit(f"Missing canonical address in {path.name}")
        indexed.append(canonical)
    if sorted(listed) != sorted(indexed):
        raise SystemExit(f"Update site/sitemap.xml: {sorted(set(listed) ^ set(indexed))}")


def stage_card(output):
    # Old social links are content-addressed. Only retain the named originals.
    for name in previous_cards:
        old = public_bytes(site / name)
        if card_name(old) != name:
            raise SystemExit(f"{name} must keep its original bytes")
        (output / name).write_bytes(old)
    image = public_bytes(site / "share.png")
    card = card_name(image)
    (output / "share.png").write_bytes(image)
    (output / card).write_bytes(image)
    for name in ("index.html", "guides.html", *guide_pages):
        page = output / name
        html = public_bytes(page)
        if html.count(b'/share.png"') != 2:
            raise SystemExit(f"Expected two social image URLs ending in /share.png in {name}")
        page.write_bytes(html.replace(b'/share.png"', f'/{card}"'.encode()))


def stage_assets(output):
    stage_card(output)
    for name in ("404.html", "sitemap.xml"):
        (output / name).write_bytes(public_bytes(site / name))
    for name in ("home.css", "lab.css", "guides.css"):
        (output / name).write_bytes(public_bytes(site / "src" / name))
    (output / "senuelo.svg").write_bytes(public_bytes(root / "docs/assets/senuelo.svg"))
    notices = [
        public_bytes(site / "shadcn-LICENSE"),
        public_bytes(site / "node_modules/lowlight/license"),
    ]
    for package in (
        "@noble/ciphers", "@noble/hashes",
        "highlight.js",
        "react", "react-dom", "scheduler", "@phosphor-icons/react",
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

    # Keep the rendered HTML and its browser code in sync across CDN updates.
    for page, assets in (
        ("index.html", ("style.css", "home.css", "home.js")),
        ("lab.html", ("style.css", "lab.css", "lab.js")),
        *((page, ("style.css", "guides.css", "guides.js")) for page in ("guides.html", *guide_pages)),
        ("spec/index.html", ("style.css", "spec/reader.css", "spec/reader.js")),
    ):
        path = output / page
        html = path.read_text(encoding="utf-8")
        for name in assets:
            digest = hashlib.sha256(public_bytes(output / name)).hexdigest()[:16]
            href = os.path.relpath(output / name, path.parent)
            if not href.startswith("."):
                href = "./" + href
            html = html.replace(f'"{href}"', f'"{href}?v={digest}"')
        path.write_text(html, encoding="utf-8")


def stage(output):
    output = output.parent.resolve() / output.name
    tag = check_examples()
    with tempfile.TemporaryDirectory() as tmp:
        build = Path(tmp).resolve()
        subprocess.run(["node", "build.mjs", build, tag], cwd=site, check=True)
        output.mkdir()
        reference(output, build)
        for name in (
            "index.html", "home.js", "lab.html", "lab.js", "explorer.html", "storage.html", "style.css", "locations.svg", "write.svg", "read.svg", "open.svg",
            "guides.html", *guide_pages, "guides.js", "senuelo.mjs", "example.mjs", "phone.mjs", "workflow.mjs", "branches.mjs", "lookup.mjs", "configurable.mjs", "rows.mjs",
        ):
            (output / name).write_bytes(public_bytes(build / name))
    stage_assets(output)
    # Use fixed ZIP metadata. Never include a directory recursively.
    with ZipFile(output / "verify-email.zip", "w") as archive:
        for name in ("Cargo.toml", "Cargo.lock", "src/main.rs", "src/email.json", "LICENSE"):
            source = (root if name == "LICENSE" else example) / name
            archive.writestr(ZipInfo("verify-email/" + name), public_bytes(source))

    check_bundle(output)
    check_pages(output)
    print("Verified local links and the public download")


def previous_assets(preview):
    # Before the exercises moved into Guides they had a dedicated browser bundle.
    bundle = preview / "site.js"
    page = preview / "storage.html"
    if bundle.is_file() and page.is_file():
        digest = hashlib.sha256(public_bytes(bundle)).hexdigest()[:16]
        if f'"./site.js?v={digest}"'.encode() in public_bytes(page):
            yield bundle

    # Retire only the exact copy generated by the previous preview.
    original = preview / "share.png"
    if original.is_file():
        image = public_bytes(original)
        candidate = preview / card_name(image)
        if candidate.is_file() and public_bytes(candidate) == image:
            yield candidate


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
            if preview.is_symlink():
                raise SystemExit("Unexpected symlink at site/dist.")
            obsolete = [asset for asset in previous_assets(preview) if not (generated / asset.name).exists()]
            if any(
                entry.is_symlink() or not (
                    (entry.is_file() and (generated / entry.relative_to(preview)).is_file())
                    or entry in obsolete
                    or (entry == preview / "spec" and entry.is_dir())
                )
                for entry in preview.rglob("*")
            ):
                raise SystemExit("Unexpected files in site/dist. Choose a fresh output path.")
            shutil.copytree(generated, preview, dirs_exist_ok=True)
            for asset in obsolete:
                asset.unlink()
    elif options.output:
        stage(options.output)
    else:
        with tempfile.TemporaryDirectory() as work:
            stage(Path(work) / "public")
