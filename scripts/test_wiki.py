"""Check README recipe links and examples before and after wiki rendering."""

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
    recipes = (
        ("JavaScript", "js", "site/example.mjs"),
        ("Python", "python", "bindings/python/pickup.py"),
        ("Rust", "rust", "crates/senuelo/examples/pickup_phone.rs"),
        ("Shell", "sh", "cmd/senuelo/examples/pickup.sh"),
        ("C", "c", "crates/senuelo-ffi/examples/pickup.c"),
        ("SQLite", "rust", "crates/senuelo-sqlite/examples/quickstart.rs"),
        ("PostgreSQL", "rust", "crates/senuelo-postgres/examples/billing.rs"),
    )

    def setUp(self):
        self.readme = (wiki.ROOT / "README.md").read_text(encoding="utf-8")
        self.examples = (wiki.SOURCE / "Examples.md").read_text(encoding="utf-8")

    def check_links(self, readme):
        table = readme.partition("\n## Examples by language\n")[2].partition("\n## ")[0]
        for heading, _, _ in self.recipes:
            self.assertIn(f"](docs/wiki/Examples.md#{heading.lower()})", table, heading)

    def check_examples(self, markdown):
        for heading, language, path in self.recipes:
            source = (wiki.ROOT / path).read_text(encoding="utf-8")
            if heading in ("SQLite", "PostgreSQL"):
                # The adapters show only the transaction containing both reads.
                transaction = re.search(
                    r"^    let (?:mut )?read = db.*?^    read\.commit\(\)\?;\n",
                    source,
                    re.MULTILINE | re.DOTALL,
                )
                self.assertIsNotNone(transaction, f"Missing read example in {path}")
                source = textwrap.dedent(transaction[0])
            section = markdown.partition(f"\n## {heading}\n")[2].partition("\n## ")[0]
            self.assertIn(f"```{language}\n{source}```", section, f"Update {heading} from {path}")

    def test_recipes(self):
        self.check_links(self.readme)
        self.check_examples(self.examples)
        self.check_examples(wiki.render()["Examples.md"])

    def test_missing_recipe_link(self):
        broken = self.readme.replace("Examples.md#python)", "Examples.md#typo)")
        self.assertNotEqual(broken, self.readme)
        with self.assertRaisesRegex(AssertionError, "Python"):
            self.check_links(broken)

    def test_changed_read_transaction(self):
        broken = self.examples.replace("read.commit()?;", "read.rollback()?;", 1)
        self.assertNotEqual(broken, self.examples)
        with self.assertRaisesRegex(AssertionError, "SQLite"):
            self.check_examples(broken)


if __name__ == "__main__":
    unittest.main()
