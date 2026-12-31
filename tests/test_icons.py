"""Every icon the interface names has to be in the small icon font (frontend/src/icons.txt, scripts/icons.sh)."""
import re
import unittest
from pathlib import Path

SRC = Path(__file__).resolve().parent.parent / "frontend" / "src"
SPAN = re.compile(r'<span class="material-symbols-rounded"[^>]*>([^<]*)</span>')


class Icons(unittest.TestCase):
    def test_every_used_icon_is_in_the_font(self):
        known = set((SRC / "icons.txt").read_text().split())
        used = set()
        for path in (SRC / "app").rglob("*"):
            if path.suffix not in (".ts", ".html") or path.name.endswith(".spec.ts"):
                continue
            text = path.read_text(encoding="utf-8")
            used.update(re.findall(r"\bicon: '([a-z_]+)'", text))
            for inner in SPAN.findall(text):
                # Plain name, or a binding whose results are the quoted words after "?"
                words = re.findall(r"'([a-z_]+)'", inner.split("?", 1)[1]) if "?" in inner else re.findall(r"^\s*([a-z_]+)\s*$", inner)
                used.update(words)
        self.assertGreater(len(used), 40)
        self.assertEqual(sorted(used - known), [])
        self.assertIn("base64,", (SRC / "styles" / "_icons.scss").read_text())


if __name__ == "__main__":
    unittest.main()
