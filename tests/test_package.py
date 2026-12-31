"""Renders the page with stand-ins for OctoPrint. Needs a built frontend (npm --prefix frontend run build)."""
import re
import sys
import types
import unittest
from pathlib import Path
from unittest import mock

ROOT = Path(__file__).resolve().parent.parent
INDEX = ROOT / "octoprint_octonext" / "static" / "dist" / "browser" / "index.html"


def load_plugin():
    plugin = types.ModuleType("octoprint.plugin")
    for name in ("UiPlugin", "AssetPlugin", "TemplatePlugin", "SettingsPlugin", "SimpleApiPlugin", "BlueprintPlugin"):
        setattr(plugin, name, type(name, (), {}))
    plugin.BlueprintPlugin.route = staticmethod(lambda *args, **kwargs: lambda f: f)
    octoprint = types.ModuleType("octoprint")
    octoprint.plugin = plugin
    permissions = types.ModuleType("octoprint.access.permissions")
    permissions.Permissions = mock.MagicMock()
    printer = types.ModuleType("octoprint.printer")
    printer.PrinterCallback = object
    modules = {
        "octoprint.printer": printer,
        "octoprint.server": types.ModuleType("octoprint.server"),
        "octoprint.server.util": mock.MagicMock(),
        "flask": mock.MagicMock(),
        "octoprint": octoprint,
        "octoprint.plugin": plugin,
        "octoprint.access": types.ModuleType("octoprint.access"),
        "octoprint.access.permissions": permissions,
    }
    with mock.patch.dict(sys.modules, modules), mock.patch.object(sys, "path", [str(ROOT), *sys.path]):
        sys.modules.pop("octoprint_octonext", None)
        import octoprint_octonext

        return octoprint_octonext


class Page(unittest.TestCase):
    @unittest.skipUnless(INDEX.exists(), "frontend not built")
    def test_finds_every_script_and_style_of_the_build(self):
        styles, scripts = load_plugin().OctonextPlugin()._built_assets()
        html = INDEX.read_text(encoding="utf-8")
        self.assertEqual(len(scripts), len(re.findall(r"<script", html)))
        self.assertEqual(len(styles), len(re.findall(r'rel="stylesheet"', html)))
        for name in scripts + styles:
            self.assertTrue((INDEX.parent / name).is_file(), name)

    def test_start_page_and_ways_back_to_classic(self):
        module = load_plugin()
        plugin = module.OctonextPlugin()

        def handles(args, default=True, first_run=False, built=True, env="1"):
            plugin._settings = mock.Mock()
            plugin._settings.get_boolean.return_value = default
            plugin._settings.global_get_boolean.return_value = first_run
            with mock.patch.object(module, "_INDEX", mock.Mock(is_file=lambda: built)):
                with mock.patch.dict("os.environ", {"OCTONEXT_ENABLED": env}):
                    return plugin.will_handle_ui(mock.Mock(args=args))

        self.assertTrue(handles({}))
        self.assertFalse(handles({}, default=False))
        self.assertTrue(handles({"octonext": "1"}, default=False))
        self.assertFalse(handles({"octonext": "0"}))
        self.assertFalse(handles({}, first_run=True))
        self.assertFalse(handles({}, built=False))
        self.assertFalse(handles({"octonext": "1"}, built=False))
        self.assertFalse(handles({"octonext": "1"}, env="0"))

    def test_update_check_is_off_without_a_repository(self):
        module = load_plugin()
        plugin = module.OctonextPlugin()
        plugin._identifier, plugin._plugin_name, plugin._plugin_version = "octonext", "OctoNext", "1.2.3"
        with mock.patch.object(module, "GITHUB_REPO", ""):
            self.assertEqual(plugin.get_update_information(), {})
        with mock.patch.object(module, "GITHUB_REPO", "owner/name"):
            info = plugin.get_update_information()["octonext"]
        self.assertEqual(
            info["pip"].format(target_version="1.2.4"),
            "https://github.com/owner/name/releases/download/1.2.4/octonext-1.2.4-py3-none-any.whl",
        )


if __name__ == "__main__":
    unittest.main()
