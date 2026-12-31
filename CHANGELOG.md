# Changelog

## 0.11.1

- Settings: the list on the left keeps its length. Four groups unfold on a click, one at a time.
- Fixed: names like "space_dashboard" were visible for a moment instead of the icons. The icons now come with the page and need 8 KB instead of 350.

## 0.11.0

- Settings in one window: a list on the left with the basics first, then all settings of OctoPrint and its plugins. No new tab and no classic interface any more.

## 0.10.0

- All settings of OctoPrint and its plugins in the look of OctoNext, light or dark. They open from the settings page in a new tab, and closing them leads back.

## 0.9.3

- `C` opens the camera page, and the menu shows the key like for the other pages. On the dashboard a click on the picture still makes it large.

## 0.9.2

- Fixed: right after OctoPrint started, for example after an update, the first page could be the classic interface instead of OctoNext.

## 0.9.1

- After an update the page waits until OctoPrint is completely ready, instead of showing its waiting page.

## 0.9.0

- Updates inside OctoNext: a message at the top when there is a new version of OctoNext, OctoPrint or another plugin, with one button to install it. Administrators only, never during a print.
- Settings page: updates, camera, start page. Buttons open plugins, printer profile, connection, users, backup and logs at the right place in the classic settings.
- The login page has the look of OctoNext when it is the start page, light or dark like your system.

## 0.8.5

- A click on the camera picture opens it large, another one makes it small again.

## 0.8.4

- Updates explained in About and in the README. OctoPrint finds new versions by itself about once a day, and "Update now" installs them. To look right away: Settings > Software Update > Check for updates.
- More buttons explain themselves in a tooltip: print, pause, cancel, upload, preheat, extruder, motors, connection.

## 0.8.3

- First public release.
- A click on a file in the list loads it at the top. Not while something prints.
- The camera has its own page in the menu again.
- `K` searches the files, instead of Cmd+K. Like all keys it does nothing while you type in a field.

## 0.8.2

- Smooth edges for the small logo while it moves.
- Fixed: tiny moves showed up in the 3D view as blocks sticking out of the part.

## 0.8.1

- Temperature chart: up to 12 hours, drag it with the mouse or a finger to look back. The plugin remembers them, also while no page is open, until OctoPrint restarts.
- Preheat: nothing is chosen until you choose it.
- Language menu with the names of all languages.
- Can be put on the home screen of a phone or tablet, where it opens full screen like an app.
- Buttons explain themselves in a tooltip.
- Safety: joystick and Z slider also stop when the mouse is released outside the window or the window loses the focus.
- Cmd+K or Ctrl+K searches the files.
- About is in the menu and shows the whole changelog. The logo keeps moving from O to N.
- The package is called OctoNext, like the plugin. Remove an older version before installing this one; the settings stay.
- Updates are offered inside OctoPrint.

## 0.8.0

- G-code viewer in the menu: the selected file layer by layer from above, drawn live during a print, with the position of the nozzle. It takes the place of the webcam page; the camera is on the dashboard.
- Camera and 3D view open large on the same page. A click on a part picture opens its 3D view there too.
- The 3D view shows the nozzle where it prints, and can be turned to see the part from below.
- Keyboard shortcuts, for example C for the camera and 3 for the 3D view. `?` shows them all. None of them moves the printer.
- New logo: eight balls form an O and join into an N. It is also the loading animation.
- About page with features, keyboard help and this changelog.

## 0.7.0

- Dashboard: temperatures and chart together, camera and 3D view of the selected file side by side.
- Pictures of the parts in the file list. The browser draws each file once, the plugin stores the picture.
- Files damaged by a failing SD card are marked in the list.
- Six languages: English (default), German, Greek, Spanish, French and Russian. Texts are fetched only when chosen.

## 0.6.0

- 3D view of every G-code file: turn, zoom, choose a colour, go through the layers, follow a running print. Drawn by the browser, not by the Raspberry Pi.
- "Start with OctoNext": the printer address can open OctoNext. If it cannot start, the classic interface opens by itself. `?octonext=0` always opens the classic one.

## 0.5.1

- Built with Angular 22 and TypeScript 6. No known vulnerabilities in runtime or build packages.

## 0.5.0

- Works with OctoPrint 1.11 and 2.0.
- English and Greek interface.
- New: temperature chart, end time, layer and Z height, connect and disconnect, upload progress with cancel, timelapse page.
- Buttons follow the OctoPrint permissions of the account.
- Safety: moves, homing and extrusion use OctoPrint's own commands, which refuse during a print and restore absolute extrusion after a pause. Homing during a pause asks. The joystick stops when released. Controls lock when the connection is lost. Uploads never replace a file without asking.
- Security: no API key in the page, Content Security Policy, limits for the layer scan, path prefix part of the page cache key.
- Fixed: changing the password never worked.
- Light theme with a sun/moon switch. Follows the system preference until a choice is made.
- Camera on the dashboard, sharing one component with the Webcam page. Reads URL, flip and rotation from OctoPrint settings.
- Print protection: motion and extruder controls lock while printing; temperature, fan and power commands ask for confirmation.
- Phones and tablets: the plugin page now sends a viewport tag and a doctype (the responsive layout never applied when installed), bottom tab bar, and reachable power, notifications and legacy buttons.
- Fonts and icons are bundled. No Google Fonts request, so icons work without internet.
- Fixed: upload to the library root was blocked in the destination chooser.
- Fixed: a failed upload left the file panel disabled.
- Fixed: toasts were hidden behind the UI when installed as a plugin.
- Fixed: live temperatures from the socket were ignored (only the 4s poll worked), and a second socket could open at startup.
- Fixed: clicking outside the power and notifications menus now closes them.
- Fixed: a late script error no longer covers a working UI with the failure screen.
- Dependencies refreshed within Angular 21; lockfile in sync again.

## 0.4.13

- Last/Average print column widened (`280–360px`); long file names now use CSS ellipsis without premature JS truncation.
- Tree view: nested folder/file rows show a subtle cyan→violet vertical guide on the left edge to make hierarchy obvious. Indent step bumped from 18 to 24px.

## 0.4.12

- "Both" preheat button no longer permanently highlighted; only the last-clicked action keeps the gradient/glow active state.

## 0.4.11

- File rows are now draggable; dropping a file onto a folder row moves it via `POST /api/files/local/<path>` `{command: "move"}`. Same folder highlight as upload drop.
- Upload picker now opens a themed destination chooser (root by default, plus all existing folders) before sending. New themed `choose` modal kind with radio-style cards.
- Preheat action buttons (Both / Cool / Hotend / Bed) now persist a sticky "active" state showing the last triggered action with the same gradient + glow as preset chips.

## 0.4.10

- Preheat action buttons (Both / Cool / Hotend / Bed) now share the same hover lift and active glow as the preset chips above them. Cool keeps its blue tint; primary `Both` deepens its glow.

## 0.4.9

- Plugin now bundles its own `version.json` and `_version.py` next to `__init__.py` so the injected `OCTONEXT_CONFIG.version` always matches the installed wheel (no more `0.1.0` fallback in the footer).
- Files browser now shows two timestamps per file: a cloud icon for upload date and a history icon (cyan) for the last printed date pulled from `prints.last.date`.
- "Add preset" modal now offers Name + Hotend + Bed fields directly, with smart defaults from current Custom values, instead of a single name prompt.

## 0.4.8

- Version pill restored to sidebar footer; removed from the power menu header.
- Generated `version.generated.ts` from `version.json` so the footer fallback always reflects the actual build (no more hardcoded `0.1.0`).
- Preset chips now have proper hover and active states (cyan→violet gradient + cyan border + glow), matching the `Both` button.

## 0.4.7

- Folders can now be deleted with a themed confirm modal warning that everything inside will be removed.
- Files dropped onto a folder row upload directly into that folder; folder highlights cyan during drag-over.
- Modal prompt save button now enables correctly while typing (signal-backed).
- Modal host uses `display: contents` so it never blocks pointer events on the rest of the UI.
- Switched Angular routing to hash mode so refreshes inside OctoNext (`/?octonext=1#/dashboard`, etc.) no longer 404.
- Renamed app symbol from M to N.
- Files browser load icon swapped to `playlist_add`.

## 0.4.5

- Logo redrawn from M to N.
- Job hero is now sticky at top while scrolling; sidebar stays sticky too.
- Reordered job hero columns: `[info | actions | stats]` so Last/Average print sit on the far right and the info column is no longer overly wide.
- Preheat actions reorganized: row 1 = Both / Cool, row 2 = Hotend / Bed.
- Removed TPU preset; added a dashed `+ Add preset` chip that prompts for a name and saves a user preset (deletable via × on hover). User presets persist in `localStorage`.
- File browser no longer has an inner scroll; the page scrolls naturally so the full list is browsable.

## 0.4.4

- Files row icons (Load / Delete) now use the same square-rounded icon button style as the notifications bell. Delete keeps a red bin and turns solid red on hover.
- Refresh button in the files browser header is now a square icon button matching the bell.
- Sidebar footer shows the OctoNext version pill (e.g. `OctoNext v0.4.4`).

## 0.4.3

- Layout reshuffle: Last print + Average print KPIs now live on the right side of the Current Job hero (compact stats column).
- Preheat presets card moved into the third KPI slot next to the gauges (compact 2x2 action grid). Removes the large standalone preheat row.
- Job hero stays usable on tablet/mobile via responsive collapse to two-row layout.

## 0.4.2

- Files browser: added **Load** button (selects a file without starting print). Use Print on dashboard hero afterwards.
- Custom preheat targets now have ± steppers (5° increments) plus a wide "Set hotend → X°" / "Set bed → X°" action button.
- Stopped temperature gauge "loop to 0" flicker: incoming socket and poll updates now keep last good value when a field arrives null/missing instead of resetting it.
- Print button on hero is disabled when there is no loaded job.

## 0.4.1

- Custom preheat preset is now first in the row and selected by default; backed by editable temperature inputs in the Hotend and Heated bed cards (persisted in `localStorage`).
- Per-card "Set" buttons fire `M104`/`M140` immediately for the configured custom temps.
- Z-index fix: notifications panel and power menu now use fixed positioning anchored to the sidebar so file/main panels never overlap them.

## 0.4.0

- Replaced all browser dialogs with themed modal service (confirm/prompt). Dismiss on Esc, backdrop click, or X.
- Rewrote dashboard files panel as a tree browser: folders expand/collapse, search across all files, sort by Newest/Name/Size/Print time, pagination (30 rows + Load more).
- Whole-panel drag-and-drop upload area; multi-file upload accepted.
- Created folders surface immediately after refresh.
- Removed "Files" link from sidebar nav (browser lives on dashboard).
- Added 4s polling fallback for `/api/printer` so gauges keep updating even if SockJS auth lags.

## 0.3.2

- Per-file print time now prefers measured history (`statistics.lastPrintTime`, `averagePrintTime`, `prints.last.printTime`) over slicer/G-code estimate, with a `MEASURED` vs `EST` badge.
- Dashboard KPI: Last print (filename, duration, date) and weighted Average print across all recorded prints, with total print count.

## 0.3.1

- Preheat presets card on dashboard (PLA / PETG / ABS / TPU) with big buttons: Preheat both, Hotend, Bed, Cool down.
- Per-file ETA badge in dashboard files panel and Files page from G-code analysis.

## 0.3.0

- Live telemetry fix: socket sends OctoPrint auth message (`{auth: "<user>:<session>"}`) after connect; gauges and progress now update without page refresh.
- User identity card in sidebar (avatar, name, role).
- Power menu adds Change password (inline form with validation), plus Restart OctoPrint, Reboot, Shut down, Log out.
- Notifications bell with unread badge; captures lifecycle events (PrintStarted/Done/Failed/Cancelled/Paused/Resumed, Connected/Disconnected, Error) and plugin popups.
- Dashboard hero: Print / Pause(toggle Resume) / Cancel as bold buttons with progress bar, % complete, time left/elapsed.
- Files panel on dashboard with whole-area drag-drop, multi-file upload, Create Folder, Refresh.

## 0.2.7

- Authentication overhaul: session-based auth via cookies; CSRF interceptor handles OctoPrint port-suffixed cookie (`csrf_token_P<port>`) and sends `X-CSRF-Token`, `X-CSRFToken`, `X-XSRF-Token` headers on writes.
- AuthService switched to `GET /api/currentuser`; auth chip turns green on valid session without API key.

## 0.2.6

- Restyled OctoNext button in legacy navbar to match Bootstrap 2 light theme.

## 0.2.5

- Joystick mode for Motion card: circular XY pad + vertical Z slider with continuous direction-based jog at 220ms tick, deadzone, and step from form.

## 0.2.4

- Legacy navbar gets an OctoNext launcher button; OctoNext sidebar gets a Legacy button (full bidirectional switch).
- Dev proxy split into committed `proxy.conf.example.json` and gitignored `proxy.conf.json`.
- README rewritten: install steps, switching between UIs, optional local dev workflow, safety/kill switch, recovery.

## 0.2.3

- CSRF interceptor introduced; passive login switched to safe GET path.

## 0.2.2

- Power menu (sidebar footer): restart OctoPrint, reboot, shutdown, logout, with confirms.
- API key fallback wired (used only when present in plugin context).

## 0.2.1

- Plugin wrapper background harmonized with Angular shell so dark theme applies inside OctoPrint.

## 0.2.0

- Modern dark glass UI: sidebar nav with brand mark, Material Symbols icons, Inter + JetBrains Mono fonts.
- Dashboard reorganized: gradient title, status pills, KPI cards, animated SVG gauges, activity feed.
- Control rebuilt: jog pad, step preset chips, neon home, grouped extruder + heaters/fan cards.
- Webcam panel with `videocam_off` fallback; Terminal with prompt-style composer.

## 0.1.6

- Fixed Angular ESM bootstrap: preserved `type="module"` and `<link rel="modulepreload">` from built `index.html` when injecting into the OctoPrint shell.

## 0.1.5

- Removed bootstrap timer in fallback overlay so slow Pi boots no longer trigger false "OctoNext failed to load".

## 0.1.4

- Stripped Angular's body content; injected only `<app-root>` and rebuilt asset list with normalized plugin paths.

## 0.1.3

- Plugin upgraded to `AssetPlugin`; static asset path resolution corrected for installed wheel.

## 0.1.2

- Wrapped UI HTML with `make_response()` so OctoPrint's caching layer can attach headers.

## 0.1.1

- Inlined the Jinja template via `render_template_string` to avoid `TemplateNotFound` on packaged installs.

## 0.1.0

- Bootstrapped OctoNext UiPlugin + Angular SPA integration.
- Non-destructive activation gate (`/?octonext=1`) and runtime kill switch (`OCTONEXT_ENABLED=0`).
- MVP screens: Dashboard, Control, Files, Webcam, Terminal.
- Core API + socket plumbing and global feedback toasts.
- CI and tag-based release workflows.
- Validated live commands against OctoPrint 1.11.7.
