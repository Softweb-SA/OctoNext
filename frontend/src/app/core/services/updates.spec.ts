import { describe, expect, it } from 'vitest';
import { toItems } from './updates.service';

const entry = (more = {}) => ({ displayName: 'X', displayVersion: '1.0', updateAvailable: false, updatePossible: true, error: null, information: { remote: { value: '1.0', release_notes: 'https://example.org/1' } }, ...more });

describe('toItems', () => {
  it('puts new versions first and ignores muted entries', () => {
    const items = toItems({ information: { octoprint: entry(), zebra: entry({ updateAvailable: true, information: { remote: { value: '2.0' } } }), octonext: entry(), muted: entry({ disabled: true }) } });
    expect(items.map((i) => i.id)).toEqual(['zebra', 'octonext', 'octoprint']);
    expect(items[0]).toMatchObject({ available: true, latest: '2.0', notes: null });
  });

  it('offers nothing that cannot be installed and trusts no odd links', () => {
    const [i] = toItems({ information: { a: entry({ updateAvailable: true, updatePossible: false, releaseNotes: 'javascript:alert(1)' }) } });
    expect(i).toMatchObject({ available: false, notes: null });
  });

  it('knows a failed check', () => {
    expect(toItems({ information: { a: entry({ error: 'ratelimit', information: { remote: { value: '?' } } }) } })[0]).toMatchObject({ latest: null, limited: true });
    expect(toItems({})).toEqual([]);
  });
});
