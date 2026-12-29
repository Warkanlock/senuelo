"""Check wiki links and keep the README and wiki examples runnable."""

import re
import tempfile
import textwrap
import unittest
from pathlib import Path
from unittest.mock import patch

import wiki


class GuideLinks(unittest.TestCase):
    def render(self, content):
        with tempfile.TemporaryDirectory() as directory:
            source = Path(directory)
            (source / "Home.md").write_text("# Start\n", encoding="utf-8")
            (source / "_Sidebar.md").write_text(content, encoding="utf-8")
            with patch.object(wiki, "SOURCE", source):
                return wiki.render()["_Sidebar.md"]

    def test_relative_pages(self):
        for page in ("Home.md", "./Home.md"):
            with self.subTest(page=page):
                self.assertEqual(
                    self.render(f"[Start]({page}#start)"),
                    f"[Start]({wiki.WIKI}Home#start)",
                )

    def test_missing_page_or_heading(self):
        for target in ("./Missing.md", "./Home.md#missing"):
            with self.subTest(target=target):
                with self.assertRaises(SystemExit) as error:
                    self.render(f"[Link]({target})")
                self.assertIn(target, str(error.exception))

    def test_external_link(self):
        link = "[External](https://example.org/Home.md#other)"
        self.assertEqual(self.render(link), link)


class PublishedExamples(unittest.TestCase):
    def test_highlighted_examples_match_sources(self):
        pages = {
            "README.md": (wiki.ROOT / "README.md").read_text(encoding="utf-8"),
            "Examples.md": wiki.render()["Examples.md"],
        }
        for language, path in (
            ("js", "site/example.mjs"),
            ("python", "bindings/python/pickup.py"),
            ("rust", "crates/senuelo/examples/pickup_phone.rs"),
            ("sh", "cmd/senuelo/examples/pickup.sh"),
            ("c", "crates/senuelo-ffi/examples/pickup.c"),
            ("rust", "crates/senuelo-sqlite/examples/quickstart.rs"),
            ("rust", "crates/senuelo-postgres/examples/billing.rs"),
        ):
            source = (wiki.ROOT / path).read_text(encoding="utf-8")
            if path.startswith(("crates/senuelo-sqlite/", "crates/senuelo-postgres/")):
                # The adapters show only the transaction containing both reads.
                transaction = re.search(
                    r"^    let (?:mut )?read = db.*?^    read\.commit\(\)\?;\n",
                    source,
                    re.MULTILINE | re.DOTALL,
                )
                self.assertIsNotNone(transaction, f"Missing read example in {path}")
                source = textwrap.dedent(transaction[0])
            for name, markdown in pages.items():
                with self.subTest(page=name, source=path):
                    self.assertTrue(
                        f"```{language}\n{source}```" in markdown,
                        f"Update the {language} block from {path} in {name}",
                    )


if __name__ == "__main__":
    unittest.main()
