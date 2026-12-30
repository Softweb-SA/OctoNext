const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const versionFile = path.join(root, 'version.json');
const frontendPackageFile = path.join(root, 'frontend', 'package.json');
const appVersionFile = path.join(root, 'frontend', 'src', 'app', 'version.generated.ts');
const pluginVersionPyFile = path.join(root, 'octoprint_octonext', '_version.py');
const pluginVersionJsonFile = path.join(root, 'octoprint_octonext', 'version.json');

const { version } = JSON.parse(fs.readFileSync(versionFile, 'utf8'));
const frontendPackage = JSON.parse(fs.readFileSync(frontendPackageFile, 'utf8'));

frontendPackage.version = version;
fs.writeFileSync(frontendPackageFile, `${JSON.stringify(frontendPackage, null, 2)}\n`);

const tsBanner =
`// AUTO-GENERATED — do not edit. Synced from /version.json by scripts/sync-version.js.
export const APP_VERSION = '${version}';
`;
fs.writeFileSync(appVersionFile, tsBanner);

// Make version available inside the installed plugin package (alongside __init__.py).
const pyBanner =
`# AUTO-GENERATED — do not edit. Synced from /version.json by scripts/sync-version.js.
__version__ = "${version}"
`;
fs.writeFileSync(pluginVersionPyFile, pyBanner);
fs.writeFileSync(pluginVersionJsonFile, `${JSON.stringify({ version }, null, 2)}\n`);

// The install address in the README names the version twice.
const readmeFile = path.join(root, 'README.md');
const readme = fs.readFileSync(readmeFile, 'utf8');
fs.writeFileSync(readmeFile, readme.replace(/download\/[\d.]+\/octonext-[\d.]+-py3/g, `download/${version}/octonext-${version}-py3`));

console.log(`synced version ${version}`);
