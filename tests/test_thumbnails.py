import base64
import importlib.util
import tempfile
import unittest
from pathlib import Path

_spec = importlib.util.spec_from_file_location(
    "thumbnails", Path(__file__).resolve().parent.parent / "octoprint_octonext" / "thumbnails.py"
)
thumbnails = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(thumbnails)

PNG = b"\x89PNG\r\n\x1a\n" + b"0" * 20
encode = lambda data: base64.b64encode(data).decode()  # noqa: E731


class Thumbnails(unittest.TestCase):
    def setUp(self):
        self._dir = tempfile.TemporaryDirectory()
        self.addCleanup(self._dir.cleanup)
        self.store = thumbnails.ThumbnailStore(Path(self._dir.name) / "new")

    def test_round_trip_and_new_name_after_a_change(self):
        name = self.store.name("a/b.gcode", 1, 2)
        self.assertEqual(self.store.existing(), set())
        self.store.save(name, encode(PNG))
        self.assertEqual(self.store.existing(), {name})
        self.assertEqual(self.store.load(name), (PNG, "image/png"))
        self.assertNotEqual(name, self.store.name("a/b.gcode", 2, 2))

    def test_refuses_everything_that_is_not_a_small_picture(self):
        name = self.store.name("a", 1, 1)
        svg = b"<svg onload=alert(1)>"
        for bad in (None, 5, "***", encode(svg), encode(b"RIFF1234WAVE"), encode(PNG + b"0" * thumbnails.MAX_BYTES)):
            with self.subTest(bad=str(bad)[:20]), self.assertRaises(ValueError):
                self.store.save(name, bad)
        self.assertEqual(self.store.existing(), set())

    def test_only_reads_its_own_files(self):
        (Path(self._dir.name) / "secret").write_text("x")
        for name in ("../secret", "secret", "", "A" * 40, "0" * 39):
            self.assertIsNone(self.store.load(name))


if __name__ == "__main__":
    unittest.main()
