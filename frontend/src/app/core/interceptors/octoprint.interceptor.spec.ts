import { readCsrfToken } from './octoprint.interceptor';

describe('readCsrfToken', () => {
  const at = (port: string, protocol = 'http:') => ({ port, protocol });

  it('picks the cookie of this port when several printers share a host', () => {
    const cookies = 'csrf_token_P5000=one; session=x; csrf_token_P5001=two';
    expect(readCsrfToken(cookies, at('5001'), '')).toBe('two');
    expect(readCsrfToken('csrf_token_P80=a; csrf_token_P443=b', at('', 'https:'), '')).toBe('b');
  });

  it('knows the name used below a path prefix', () => {
    expect(readCsrfToken('csrf_token_P80=a; csrf_token_P80_R|octo=b', at(''), '/octo')).toBe('b');
  });

  it('is not disturbed by malformed cookies of other apps', () => {
    expect(readCsrfToken('other%=%; csrf_token_P80=a%3Db', at('80'), '')).toBe('a=b');
  });

  it('falls back to any token and copes with none', () => {
    expect(readCsrfToken('csrf_token_P5000=one', at('8443'), '')).toBe('one');
    expect(readCsrfToken('', at('80'), '')).toBeNull();
  });
});
