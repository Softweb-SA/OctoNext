import os
import re
from pathlib import Path

import flask
import octoprint.plugin
from octoprint.access.permissions import Permissions
from octoprint.printer import PrinterCallback
from octoprint.server.util import has_permissions

from ._version import __version__
from .layers import LayerIndex
from .temperatures import TemperatureLog
from .thumbnails import ThumbnailStore

# HARDCODED: GitHub "owner/name" of the public repository. It has to match [project.urls] in pyproject.toml.
# Empty in a private build: update checks stay off and no homepage is shown.
GITHUB_REPO = "Softweb-SA/OctoNext"

_INDEX = Path(__file__).resolve().parent / "static" / "dist" / "browser" / "index.html"

# Everything the page loads comes from this server. Images may also come from a camera on another host.
# Angular adds component styles inline, so styles need 'unsafe-inline'; scripts do not.
_CSP = "; ".join(
    (
        "default-src 'self'",
        "script-src 'self'",
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data: blob: http: https:",
        "font-src 'self' data:",  # the icons are part of the stylesheet
        "connect-src 'self' ws: wss:",
        "object-src 'none'",
        "base-uri 'none'",
        "form-action 'self'",
        "frame-ancestors 'self'",
    )
)


class _TemperatureCallback(PrinterCallback):
    def __init__(self, log):
        self._log = log

    def on_printer_add_temperature(self, data):
        self._log.add(data)


class OctonextPlugin(
    octoprint.plugin.UiPlugin,
    octoprint.plugin.AssetPlugin,
    octoprint.plugin.TemplatePlugin,
    octoprint.plugin.SettingsPlugin,
    octoprint.plugin.SimpleApiPlugin,
    octoprint.plugin.BlueprintPlugin,
):
    def initialize(self):
        self._layers = LayerIndex(self._logger)
        self._thumbnails = ThumbnailStore(Path(self.get_plugin_data_folder()) / "thumbnails")
        self._temperatures = TemperatureLog()
        self._printer.register_callback(_TemperatureCallback(self._temperatures))

    # Assets of the classic interface

    def get_assets(self):
        return {"js": ["classic.js"], "css": ["classic.css"]}

    # Settings

    def get_settings_defaults(self):
        return {"default": False}  # True: "/" opens OctoNext instead of the classic interface

    # Login page of OctoPrint. It keeps its own look for those who start with the classic interface.

    def get_login_styles(self):
        if not self._settings.get_boolean(["default"]):
            return []
        return [flask.url_for("plugin.octonext.static", filename="login.css", v=__version__)]

    # Templates

    def is_template_autoescaped(self):
        return True

    def get_template_configs(self):
        return [
            {
                "type": "navbar",
                "template": "octonext_navbar.jinja2",
                "custom_bindings": False,
                "classes": ["octonext-navbar"],
            },
            {"type": "settings", "name": "OctoNext", "template": "octonext_settings.jinja2", "custom_bindings": False},
        ]

    # UI

    def will_handle_ui(self, request):
        # Whatever is wrong here, the classic interface has to come up instead.
        if _is_off(os.environ.get("OCTONEXT_ENABLED", "1")) or not _INDEX.is_file():
            return False
        value = request.args.get("octonext")
        if value is not None:
            return not _is_off(value)
        # The setup wizard only exists in the classic interface.
        return self._settings.get_boolean(["default"]) and not self._settings.global_get_boolean(["server", "firstRun"])

    def get_ui_permissions(self):
        permissions = super().get_ui_permissions()
        # Right after OctoPrint starts, its first check does not know a remembered login yet, the next one does.
        # Between the two it would open the classic interface instead, so the first check happens here.
        has_permissions(*permissions)
        return permissions

    def on_ui_render(self, now, request, render_kwargs):
        # OctoPrint caches this page for all users. Never put anything about the current user in it.
        styles, scripts = self._built_assets()
        response = flask.make_response(
            flask.render_template(
                "plugin_octonext/octonext_ui.jinja2",
                version=__version__,
                base=request.script_root,
                styles=styles,
                scripts=scripts,
            )
        )
        response.headers["Content-Security-Policy"] = _CSP
        response.headers["Referrer-Policy"] = "same-origin"
        return response

    def get_ui_additional_key_data_for_cache(self):
        # The page contains the path prefix, and OctoPrint's own key only holds host and prefix joined.
        return [repr(flask.request.script_root)]

    def get_ui_additional_tracked_files(self):
        # Without this, browsers keep the old page after an update and ask for files that are gone.
        return [str(_INDEX)]

    def get_ui_additional_etag(self, default_additional):
        return [*default_additional, __version__]

    def _built_assets(self):
        try:
            html = _INDEX.read_text(encoding="utf-8")
        except OSError:
            self._logger.error("The frontend is missing from this package: %s", _INDEX)
            return [], []
        return (
            re.findall(r'<link rel="stylesheet" href="([^"]+)"', html),
            re.findall(r'<script src="([^"]+)" type="module"', html),
        )

    # API: layers of the selected file

    def is_api_protected(self):
        return True

    def on_api_get(self, request):
        if not Permissions.STATUS.can():
            flask.abort(403)
        # The file comes from the current job, never from the request.
        job_file = self._printer.get_current_job().get("file") or {}
        path = job_file.get("path")
        if job_file.get("origin") != "local" or not path:
            return flask.jsonify(path=None, ready=True, offsets=[])
        full_path = self._file_manager.path_on_disk("local", path)
        try:
            mtime = os.path.getmtime(full_path)
        except OSError:
            return flask.jsonify(path=path, ready=True, offsets=[])
        offsets = self._layers.get(full_path, mtime)
        return flask.jsonify(path=path, ready=offsets is not None, offsets=offsets or [])

    # Temperatures

    @octoprint.plugin.BlueprintPlugin.route("/temperatures", methods=["GET"])
    def list_temperatures(self):
        """Rows of time, hotend, hotend target, bed, bed target."""
        if not Permissions.STATUS.can():
            flask.abort(403)
        return flask.jsonify(rows=self._temperatures.rows())

    # Thumbnails

    def is_blueprint_protected(self):
        return True

    def is_blueprint_csrf_protected(self):
        return True

    @octoprint.plugin.BlueprintPlugin.route("/thumbnails", methods=["GET"])
    def list_thumbnails(self):
        """Path of every file that has a picture, with the name of the picture."""
        if not Permissions.FILES_LIST.can():
            flask.abort(403)
        existing = self._thumbnails.existing()
        found = {}
        for path, stat in _files(self._file_manager.path_on_disk("local", "")):
            name = ThumbnailStore.name(path, int(stat.st_mtime), stat.st_size)
            if name in existing:
                found[path] = name
        return flask.jsonify(found)

    @octoprint.plugin.BlueprintPlugin.route("/thumbnails", methods=["POST"])
    def save_thumbnail(self):
        if not Permissions.FILES_UPLOAD.can():
            flask.abort(403)
        data = flask.request.get_json(silent=True)
        path = data.get("path") if isinstance(data, dict) else None
        try:
            known = isinstance(path, str) and self._file_manager.file_exists("local", path)
        except Exception:  # OctoPrint refuses paths outside its folder with different errors in 1.x and 2.x
            known = False
        if not known:
            flask.abort(404)
        # Date and size come from the disk, so a picture always belongs to the file it was drawn from.
        stat = os.stat(self._file_manager.path_on_disk("local", path))
        name = ThumbnailStore.name(path, int(stat.st_mtime), stat.st_size)
        try:
            self._thumbnails.save(name, data.get("image"))
        except ValueError:
            flask.abort(400)
        return flask.jsonify(name=name)

    @octoprint.plugin.BlueprintPlugin.route("/thumbnails/<name>", methods=["GET"])
    def get_thumbnail(self, name):
        if not Permissions.FILES_LIST.can():
            flask.abort(403)
        picture = self._thumbnails.load(name)
        if not picture:
            flask.abort(404)
        response = flask.make_response(picture[0])
        response.headers["Content-Type"] = picture[1]
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["Cache-Control"] = "private, max-age=31536000, immutable"  # a new picture has a new name
        return response

    # Software update

    def get_update_information(self):
        if not GITHUB_REPO:
            return {}
        user, repo = GITHUB_REPO.split("/")
        return {
            self._identifier: {
                "displayName": self._plugin_name,
                "displayVersion": self._plugin_version,
                "type": "github_release",
                "user": user,
                "repo": repo,
                "current": self._plugin_version,
                # The release asset holds the built frontend. A source archive from GitHub does not.
                "pip": f"https://github.com/{GITHUB_REPO}/releases/download/{{target_version}}/"
                "octonext-{target_version}-py3-none-any.whl",
            }
        }


def _files(root):
    """(path as OctoPrint writes it, stat) of every visible file."""
    for folder, folders, names in os.walk(root):
        folders[:] = [f for f in folders if not f.startswith(".")]
        for name in names:
            if not name.startswith("."):
                full = Path(folder, name)
                yield full.relative_to(root).as_posix(), full.stat()


def _is_off(value):
    return value.strip().lower() in {"0", "false", "off", "no"}


__plugin_name__ = "OctoNext"
__plugin_pythoncompat__ = ">=3.9,<4"
if GITHUB_REPO:
    __plugin_url__ = f"https://github.com/{GITHUB_REPO}"


def __plugin_load__():
    global __plugin_implementation__, __plugin_hooks__
    __plugin_implementation__ = OctonextPlugin()
    __plugin_hooks__ = {
        "octoprint.plugin.softwareupdate.check_config": __plugin_implementation__.get_update_information,
        "octoprint.theming.login": __plugin_implementation__.get_login_styles,
    }
