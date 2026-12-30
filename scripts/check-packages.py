"""Exercise the unpacked Rust crates and a consumer that has no workspace paths."""

import json
import os
import shutil
import subprocess
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def cargo(*args, cwd=ROOT):
    subprocess.run(["cargo", *args], cwd=cwd, check=True)


def main():
    metadata = json.loads(subprocess.check_output(
        ["cargo", "metadata", "--locked", "--no-deps", "--format-version=1"], cwd=ROOT
    ))
    cargo("package", "--workspace", "--exclude", "senuelo-cli", "--locked", "--offline")
    # Cargo verifies each archive by extracting and building it here.
    output = Path(metadata["target_directory"]) / "package"
    packages = {}
    for crate in metadata["packages"]:
        if crate["publish"] == []:
            continue
        name = crate["name"]
        package = output / f"{name}-{crate['version']}"
        packages[name] = package
        files = {
            "LICENSE": ROOT / "LICENSE",
            "README.md": Path(crate["manifest_path"]).parent / "README.md",
        }
        if name in ("senuelo", "senuelo-ffi"):
            fixtures = ["v1.json", "v2.json"]
            if name == "senuelo":
                fixtures.append("rows-v2.json")
            for fixture in fixtures:
                files["tests/" + fixture] = ROOT / "vectors" / fixture
        if name == "senuelo-recovery":
            files["tests/recovery.json"] = ROOT / "vectors/recovery.json"
        for relative, source in files.items():
            target = package / relative
            if target.is_symlink() or target.read_bytes() != source.read_bytes():
                raise SystemExit(f"Invalid or stale {relative} in {name}")

    core = packages["senuelo"]
    cargo("test", "--locked", "--offline", "--manifest-path", core / "Cargo.toml")
    with tempfile.TemporaryDirectory() as directory:
        # Use the packaged core for the adapter's registry dependency.
        demo = Path(directory)
        sqlite = packages["senuelo-sqlite"]
        manifest = demo / "Cargo.toml"
        manifest.write_text(
            '[package]\nname = "billing-demo"\nversion = "0.0.0"\nedition = "2021"\n'
            '[dependencies]\n'
            f'senuelo = {{ path = {json.dumps(str(core))} }}\n'
            f'senuelo-sqlite = {{ path = {json.dumps(str(sqlite))} }}\n'
            '[patch.crates-io]\n'
            f'senuelo = {{ path = {json.dumps(str(core))} }}\n',
            encoding="utf-8",
        )
        shutil.copyfile(ROOT / "Cargo.lock", demo / "Cargo.lock")
        (demo / "src").mkdir()
        for source in (
            sqlite / "examples/quickstart.rs",
            sqlite / "examples/separate_rows.rs",
            sqlite / "examples/independent_stores.rs",
            core / "examples/in_place.rs",
        ):
            shutil.copyfile(source, demo / "src/main.rs")
            cargo("run", "--quiet", "--offline", "--manifest-path", manifest)
    print("Verified crate contents, packaged core tests and four consumer examples")


if __name__ == "__main__":
    # Cargo keys its temporary registry by target path and package version.
    # Two development snapshots can have the same version and different APIs.
    with tempfile.TemporaryDirectory() as target:
        os.environ["CARGO_TARGET_DIR"] = target
        main()
