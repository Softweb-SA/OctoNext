"""Finds where each layer starts in a G-code file, so the UI can turn a file position into a layer number."""

import re
import threading
import time

# Cura/ideaMaker ";LAYER:3", PrusaSlicer/SuperSlicer/OrcaSlicer ";LAYER_CHANGE",
# Bambu Studio "; CHANGE_LAYER", Simplify3D "; layer 3, Z = 0.8"
_MARKER = re.compile(rb"^;[ \t]?(?:LAYER:[ \t]*-?\d+|LAYER_CHANGE|CHANGE_LAYER|layer \d+,)", re.MULTILINE)
_CHUNK = 256 * 1024
_MAX_LINE = 1024  # markers are short; a file without line breaks must not end up in memory
_MAX_LAYERS = 100_000  # far above any real print


def find_layer_offsets(path, pause=0.02, cancelled=lambda: False):
    """
    Byte offset of every layer marker. Empty when the file is not plausible or the scan is cancelled.
    The pause leaves the CPU to the serial connection of a running print.
    """
    offsets = []
    with open(path, "rb") as f:
        while not cancelled():
            base = f.tell()
            chunk = f.read(_CHUNK)
            if not chunk:
                return offsets
            chunk += f.readline(_MAX_LINE)  # never cut a marker in half
            for m in _MARKER.finditer(chunk):
                if len(offsets) >= _MAX_LAYERS:
                    return []
                offsets.append(base + m.start())
            time.sleep(pause)
    return []


class LayerIndex:
    """Remembers the offsets of the latest file and scans in the background."""

    def __init__(self, logger):
        self._logger = logger
        self._lock = threading.Lock()
        self._key = None
        self._offsets = None

    def get(self, path, mtime):
        """Offsets of the file, or None while it is being scanned."""
        key = (path, mtime)
        with self._lock:
            if self._key != key:
                self._key, self._offsets = key, None
                threading.Thread(target=self._scan, args=(key,), name="octonext-layers", daemon=True).start()
            return self._offsets

    def _scan(self, key):
        try:
            offsets = find_layer_offsets(key[0], cancelled=lambda: self._key != key)
        except OSError:
            self._logger.exception("Could not read layers")
            offsets = []
        with self._lock:
            if self._key == key:  # a newer file may have replaced this one
                self._offsets = offsets
