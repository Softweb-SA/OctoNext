<p align="center"><img src="frontend/public/logo.svg" width="110" alt=""></p>
<h1 align="center">OctoNext</h1>
<p align="center">A modern, responsive interface for OctoPrint.<br>Live 3D view, G-code viewer, camera and temperatures on one page.</p>

![Dashboard with job, temperatures and chart](docs/dashboard.png)

![Camera and 3D view side by side, files with pictures of the parts](docs/camera-3d-files.png)

OctoNext is a plugin for OctoPrint. It covers the essentials for everyday printing. It is not a full replacement for the classic interface: settings, plugins and advanced work stay there, one click away.

Works with OctoPrint 1.11 and 2.0 on Python 3.9 or newer. English, German, Greek, Spanish, French and Russian. No cloud, no tracking, no external requests: fonts and icons are part of the plugin.

## Screenshots

| 3D view | G-code viewer |
|---|---|
| ![3D view of a part](docs/3d-view.png) | ![One layer from above](docs/gcode-viewer.png) |
| **Settings and updates** | **Phone** |
| ![Settings page with an update that is ready to install](docs/settings.png) | <p align="center"><img src="docs/phone.png" width="200" alt="Dashboard on a phone"></p> |

## Features

- **Dashboard**: current job with progress, time left, end time, layer and Z height; camera; temperatures with a chart that goes back up to 12 hours; preheat presets; files.
- **3D view**: turn and zoom the part of any G-code file, layer by layer, and watch a running print grow with the nozzle in place. Pictures of the parts in the file list.
- **G-code viewer**: the layer from above, drawn live as it prints.
- **Print protection**: while a job prints, motion and extruder controls are locked, here and by OctoPrint itself. Temperature, fan, G-code and power commands ask first.
- **Files**: folders, search, sorting, drag and drop, upload with progress and cancel. Existing files are never replaced without asking.
- **Control**: buttons or joystick, extruder, temperatures, fan.
- **Timelapse**: watch, download and delete videos, choose when pictures are taken.
- **Terminal**: live log and G-code.
- **Updates**: a message at the top when there is a new version, one button to install it.
- **Settings**: camera, start page and updates; next to them all settings of OctoPrint and its plugins, in the same window and the same look.
- **Light and dark theme**: follows the system until you choose. The login page follows the system.
- **Phones and tablets**: bottom navigation, large touch targets, full screen from the home screen.
- **Keyboard**: `K` search, `C` camera, `3` 3D view, `D` dashboard, `M` control, `G` G-code viewer, `L` timelapse, `T` terminal, `S` settings, `?` help, `Esc` close. No key moves the printer.
- **Permissions**: buttons follow the OctoPrint permissions of the account.

Layers are counted from the comments of Cura, PrusaSlicer, SuperSlicer, OrcaSlicer, Bambu Studio, ideaMaker and Simplify3D. Without such comments the layer is simply not shown.

## Install

You need OctoPrint 1.11 or newer and an administrator account. It takes about two minutes. Do not install while something prints.

1. Open OctoPrint in the browser and click the wrench (**Settings**) at the top.
2. Choose **Plugin Manager** on the left, then the button **Get More**.
3. Paste this address into the field **... from URL** and click **Install**:

   ```
   https://github.com/Softweb-SA/OctoNext/releases/download/0.11.1/octonext-0.11.1-py3-none-any.whl
   ```

4. When it is done, click **Restart now** and wait until OctoPrint is back.
5. Reload the page and click **OctoNext** in the top bar, or open `http://<printer>/?octonext=1`.

Nothing else to configure. Camera, connection and users come from OctoPrint.

**Without internet on the printer:** download the `.whl` file from the [latest release](https://github.com/Softweb-SA/OctoNext/releases/latest) and choose it under **... from an uploaded file** in the same window. Do not use "Source code (zip)", it does not contain the built interface.

**Open OctoNext first:** tick `Start with OctoNext` in its settings. The login page then gets the look of OctoNext too. The classic interface stays one click away.

### Update

OctoPrint looks for new versions by itself, about once a day. OctoNext then shows a message at the top with the button **Install**. To look right away: **Settings > Check now**. In the classic interface: **Settings > Software Update > Check for updates**.

### Remove

**Settings > Plugin Manager**, the bin next to OctoNext, then restart OctoPrint. Your files and printer settings are not touched.

### On a phone or tablet

Open OctoNext, then `Share > Add to Home Screen` (iPhone, iPad) or `Menu > Add to Home screen` (Android). On Android a real app window needs OctoPrint behind HTTPS; with plain HTTP the icon opens the browser. There is no offline mode, because without the printer there is nothing to show.

## If something goes wrong

- The classic interface is always at `http://<printer>/?octonext=0`. When OctoNext is the start page and cannot start, it opens by itself.
- Disable or remove the plugin in the Plugin Manager, then restart OctoPrint.
- `OCTONEXT_ENABLED=0` in the environment of OctoPrint switches the page off.

## Local Development (Optional)

You do **not** need this to use OctoNext. It is for hacking on the UI without touching the printer plugin. The dev server proxies API calls to a real printer.

1. Install frontend deps:

```bash
npm --prefix frontend install
```

2. Configure the dev proxy (kept out of git for safety):

```bash
cp frontend/proxy.conf.example.json frontend/proxy.conf.json
# edit proxy.conf.json:
#   - target: http://<your-printer-ip>
#   - X-Api-Key: a real OctoPrint API key
```

3. Run the dev server with proxy:

```bash
npm --prefix frontend run dev
```

The app is served at `http://localhost:4200/`. All `/api`, `/sockjs`, `/webcam`, `/plugin` calls are proxied to the printer with the API key header injected.

4. Plain serve without proxy (UI-only hacking):

```bash
npm --prefix frontend run start
```

5. Production build (writes into the plugin static dir):

```bash
node scripts/sync-version.js
npm --prefix frontend run build
```

6. Run tests:

```bash
npm --prefix frontend run test -- --watch=false
```

## Build the Plugin Wheel

A wheel (`.whl`) is the standard binary distribution format for Python packages (PEP 427). It is a zip with the source files and a metadata folder; pip installs it without needing to compile anything.

```bash
python3 -m venv .venv
.venv/bin/pip install build==1.6.1 setuptools==84.2.1
PYTHON=.venv/bin/python ./scripts/build.sh
```

Artifacts land in `dist/`:

- `octonext-<version>-py3-none-any.whl` (used by Plugin Manager)
- `octonext-<version>.tar.gz` (source fallback)

## Tests

```bash
npm --prefix frontend run test -- --watch=false
python3 -m unittest discover -s tests
```

Try changes against a local OctoPrint with its virtual printer, not against a machine that prints.

## Icons

The icon font holds only the icons in `frontend/src/icons.txt`. After adding a name there, run `scripts/icons.sh`; a test finds names that are missing.

## Release

1. Change `version.json`, run `node scripts/sync-version.js`, update `CHANGELOG.md`, commit.
2. Tag with the plain version, without a "v" (`0.11.1`), and push the tag. OctoPrint puts the tag into the download URL.
3. GitHub Actions tests, builds and publishes the release.

## About

Created with ♥ by [Softweb Group](https://softweb.group). Used and tested on a Creality Ender 3 Pro with a Raspberry Pi 3 B+. All versions are in the [changelog](CHANGELOG.md).

## License

AGPL-3.0-only. Bundled fonts: Inter and JetBrains Mono (OFL-1.1), Material Symbols (Apache-2.0). 3D view: three.js (MIT).
