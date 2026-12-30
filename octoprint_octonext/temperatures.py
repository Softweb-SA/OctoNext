import threading
import time
from collections import deque

KEEP_SECONDS = 12 * 3600
STEP_SECONDS = 10


class TemperatureLog:
    """The last 12 hours in memory, one row every 10 seconds, so a page opened late still shows how a print went."""

    def __init__(self):
        self._rows = deque(maxlen=KEEP_SECONDS // STEP_SECONDS)
        self._lock = threading.Lock()  # filled by the printer thread, read by the web server

    def add(self, data, now=None):
        now = time.time() if now is None else now
        tool, bed = data.get("tool0") or {}, data.get("bed") or {}
        with self._lock:
            # A clock set back (a Raspberry Pi has none of its own) must not stop the log.
            if self._rows and 0 <= now - self._rows[-1][0] < STEP_SECONDS:
                return
            self._rows.append((int(now), tool.get("actual"), tool.get("target"), bed.get("actual"), bed.get("target")))

    def rows(self, now=None):
        oldest = (time.time() if now is None else now) - KEEP_SECONDS
        with self._lock:
            return [row for row in self._rows if row[0] >= oldest]
