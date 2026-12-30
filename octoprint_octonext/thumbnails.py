"""Stores small pictures of G-code files. The browser draws them once, everybody sees them."""

import base64
import binascii
import hashlib
import re
from pathlib import Path

_NAME = re.compile(r"[0-9a-f]{40}")
_TYPES = {b"\x89PNG\r\n\x1a\n": "image/png", b"RIFF": "image/webp"}
MAX_BYTES = 60_000


class ThumbnailStore:
    # shortcut: pictures of deleted files stay (about 5 KB each), clean up when that becomes noticeable

    def __init__(self, folder):
        self._folder = Path(folder)

    @staticmethod
    def name(path, date, size):
        """A changed file gets a new name, so an old picture is never shown for it."""
        return hashlib.sha1(f"{path}|{date}|{size}".encode()).hexdigest()

    def existing(self):
        return {p.name for p in self._folder.iterdir()} if self._folder.is_dir() else set()

    def save(self, name, encoded):
        """Raises ValueError for anything that is not a small PNG or WebP picture."""
        if not isinstance(encoded, str) or len(encoded) > MAX_BYTES * 4 // 3 + 4:
            raise ValueError("too large")
        try:
            data = base64.b64decode(encoded, validate=True)
        except binascii.Error as e:
            raise ValueError("not base64") from e
        if not _image_type(data):
            raise ValueError("not a picture")
        self._folder.mkdir(parents=True, exist_ok=True)
        (self._folder / name).write_bytes(data)

    def load(self, name):
        """(bytes, content type) or None. The name comes from the request, so only our own pattern is accepted."""
        if not _NAME.fullmatch(name):
            return None
        try:
            data = (self._folder / name).read_bytes()
        except OSError:
            return None
        return data, _image_type(data) or "application/octet-stream"


def _image_type(data):
    for magic, kind in _TYPES.items():
        if data.startswith(magic) and (magic != b"RIFF" or data[8:12] == b"WEBP"):
            return kind
    return None
