import { TranslationKey } from '../i18n/en';

/** Keys that open something. None of them moves or heats the printer. */
export const SHORTCUTS: { key: string; label: TranslationKey; path: string; expand?: string; focus?: string }[] = [
  { key: 'K', label: 'files.search', path: '/dashboard', focus: 'file-search' },
  { key: 'C', label: 'camera.title', path: '/dashboard', expand: 'camera' },
  { key: '3', label: 'model.title', path: '/dashboard', expand: 'model' },
  { key: 'D', label: 'nav.dashboard', path: '/dashboard' },
  { key: 'M', label: 'nav.control', path: '/control' },
  { key: 'G', label: 'nav.viewer', path: '/viewer' },
  { key: 'L', label: 'nav.timelapse', path: '/timelapse' },
  { key: 'T', label: 'nav.terminal', path: '/terminal' },
  { key: 'S', label: 'nav.settings', path: '/settings' },
  { key: '?', label: 'nav.about', path: '/about' },
];

const TYPING = 'input:not([type=range],[type=checkbox],[type=radio],[type=color]), textarea, select, [contenteditable]';

export function shortcutFor(e: Pick<KeyboardEvent, 'key' | 'code' | 'ctrlKey' | 'metaKey' | 'altKey' | 'repeat' | 'target'>) {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return undefined;
  if (e.target instanceof Element && e.target.closest(TYPING)) return undefined;
  // Greek and Russian layouts send their own letters, French ones a sign for 3: then the place of the key counts.
  const key = /^[a-z0-9?]$/i.test(e.key) ? e.key.toUpperCase() : e.code.replace(/^(Key|Digit|Numpad)/, '');
  return SHORTCUTS.find((s) => s.key === key);
}
