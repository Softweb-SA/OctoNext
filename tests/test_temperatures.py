import importlib.util
import unittest
from pathlib import Path

spec = importlib.util.spec_from_file_location(
    "temperatures", Path(__file__).resolve().parent.parent / "octoprint_octonext" / "temperatures.py"
)
temperatures = importlib.util.module_from_spec(spec)
spec.loader.exec_module(temperatures)


class Log(unittest.TestCase):
    def test_keeps_one_row_per_step_and_twelve_hours(self):
        log = temperatures.TemperatureLog()
        for t in range(0, 13 * 3600, 2):
            log.add({"tool0": {"actual": 200, "target": 205}, "bed": {"actual": 60, "target": 60}}, now=t)
        rows = log.rows(now=13 * 3600)
        self.assertEqual((len(rows), rows[0][0]), (4320, 3600))
        self.assertEqual(rows[-1][1:], (200, 205, 60, 60))

    def test_survives_missing_heaters_and_a_clock_set_back(self):
        log = temperatures.TemperatureLog()
        log.add({"tool0": {"actual": 20, "target": 0}}, now=1000)
        log.add({"bed": None}, now=500)
        self.assertEqual(log.rows(now=1000), [(1000, 20, 0, None, None), (500, None, None, None, None)])


if __name__ == "__main__":
    unittest.main()
