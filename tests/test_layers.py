import tempfile
import unittest
from pathlib import Path
import importlib.util

_spec = importlib.util.spec_from_file_location(
    "layers", Path(__file__).resolve().parent.parent / "octoprint_octonext" / "layers.py"
)
layers = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(layers)


class FindLayerOffsets(unittest.TestCase):
    def offsets(self, data):
        with tempfile.TemporaryDirectory() as d:
            path = Path(d) / "a.gcode"
            path.write_bytes(data)
            return layers.find_layer_offsets(path, pause=0)

    def test_slicers(self):
        for marker in (b";LAYER:0", b";LAYER_CHANGE", b"; CHANGE_LAYER", b"; layer 1, Z = 0.2"):
            with self.subTest(marker=marker):
                self.assertEqual(self.offsets(b"G28\n" + marker + b"\nG1 X1\n" + marker + b"\n"), [4, 4 + len(marker) + 7])

    def test_ignores_counts_and_inline_comments(self):
        self.assertEqual(self.offsets(b";LAYER_COUNT:40\nG1 X1 ;LAYER:1\n;LAYER_HEIGHT:0.2\n"), [])

    def test_marker_across_chunk_border(self):
        filler = b"G1 X1\n" * (layers._CHUNK // 6)
        data = filler + b";LAYER:0\n" + filler + b";LAYER:1\n"
        self.assertEqual(self.offsets(data), [len(filler), len(filler) * 2 + 9])

    def test_does_not_load_a_file_without_line_breaks(self):
        self.assertEqual(self.offsets(b";LAYER:0\n" + b"x" * (layers._CHUNK * 3)), [0])

    def test_gives_up_on_absurd_layer_counts(self):
        self.assertEqual(self.offsets(b";LAYER:1\n" * (layers._MAX_LAYERS + 1)), [])

    def test_empty(self):
        self.assertEqual(self.offsets(b""), [])


if __name__ == "__main__":
    unittest.main()
