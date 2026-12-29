"""Check the public example and README against the workspace before publication."""

from html import unescape
from pathlib import Path
import os
import re
import tomllib

root = Path(__file__).resolve().parents[1]
manifest = tomllib.loads((root / "Cargo.toml").read_text(encoding="utf-8"))
tag = "v" + manifest["workspace"]["package"]["version"]
if os.environ.get("GITHUB_REF_TYPE") == "tag" and os.environ["GITHUB_REF_NAME"] != tag:
    raise SystemExit(f"Expected the release tag {tag}")
site = root / "site"
page = (site / "index.html").read_text(encoding="utf-8")
readme = (root / "README.md").read_text(encoding="utf-8")

for text, example in ((unescape(page), "senuelo-sqlite/examples/quickstart.rs"),
                      (readme, "senuelo/examples/field.rs")):
    source = (root / "crates" / example).read_text(encoding="utf-8").strip()
    if source not in text:
        raise SystemExit(f"Update the embedded copy of {example}")
    if f"git clone --branch {tag} " not in text:
        raise SystemExit(f"Update installation instructions for {tag}")

for target in re.findall(r'(?:href|src)="([^"]+)"', page):
    if target.startswith("#"):
        if page.count(f'id="{target[1:]}"') != 1:
            raise SystemExit(f"Missing or duplicate anchor {target}")
    elif not target.startswith("https://") and not (site / target).is_file():
        raise SystemExit(f"Missing site file {target}")
print(f"Verified examples, installation tag {tag}, and local site links")
