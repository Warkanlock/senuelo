"""Check the guide links and optionally render them for the GitHub wiki."""

import argparse
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "docs" / "wiki"
WIKI = "https://github.com/Warkanlock/senuelo/wiki/"
LINK = re.compile(r"(?<=\]\()(?:(?:\./)?([\w-]+\.md))?(#[\w-]+)?(?=\))")


def headings(content):
    for title in re.findall(r"^#+ (.+)$", content, re.MULTILINE):
        yield "#" + re.sub(r"[^\w -]", "", title.lower()).replace(" ", "-")


def render():
    pages = {p.name: p.read_text(encoding="utf-8") for p in SOURCE.glob("*.md")}
    if not {"Home.md", "_Sidebar.md"}.issubset(pages):
        raise SystemExit("The guide needs a home page and a sidebar.")
    anchors = {name: set(headings(text)) for name, text in pages.items()}

    def destination(match):
        target, fragment = match.groups()
        page = target or name
        if page not in pages or (fragment and fragment not in anchors[page]):
            raise SystemExit(f"{name} has a broken link to {match[0]}")
        return (WIKI + Path(target).stem if target else "") + (fragment or "")

    result = {}
    for name, text in pages.items():
        result[name] = LINK.sub(destination, text)
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--output", type=Path, help="Write into a new staging directory"
    )
    options = parser.parse_args()
    rendered = render()
    if options.output:
        options.output.mkdir()
        for name, content in rendered.items():
            (options.output / name).write_text(content, encoding="utf-8")
    print(f"Checked {len(rendered)} wiki files")


if __name__ == "__main__":
    main()
