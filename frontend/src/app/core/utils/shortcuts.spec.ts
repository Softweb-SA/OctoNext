import { describe, expect, it } from 'vitest';
import { shortcutFor } from './shortcuts';

const press = (key: string, code: string, more = {}) =>
  shortcutFor({ key, code, ctrlKey: false, metaKey: false, altKey: false, repeat: false, target: document.body, ...more })?.key;

describe('shortcutFor', () => {
  it('works on any keyboard layout', () => {
    expect(press('c', 'KeyC')).toBe('C');
    expect(press('ψ', 'KeyC')).toBe('C');
    expect(press('κ', 'KeyK')).toBe('K');
    expect(press('"', 'Digit3')).toBe('3');
    expect(press('m', 'Semicolon')).toBe('M');
    expect(press('?', 'Slash')).toBe('?');
  });

  it('leaves typing and browser shortcuts alone', () => {
    expect(press('k', 'KeyK', { metaKey: true })).toBeUndefined();
    expect(press('c', 'KeyC', { target: document.createElement('input') })).toBeUndefined();
    expect(press('Escape', 'Escape')).toBeUndefined();
  });
});
