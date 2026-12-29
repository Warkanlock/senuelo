"""Check the links that the private wiki publishes."""

import tempfile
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


if __name__ == "__main__":
    unittest.main()
