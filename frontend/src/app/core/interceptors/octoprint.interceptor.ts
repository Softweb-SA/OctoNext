import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { ConfigService } from '../services/config.service';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

// OctoPrint 2 keeps the 1.x data model for clients that ask for it; 1.x ignores the header.
const VERSION_HEADER = 'X-OctoPrint-Api-Version';
const API_VERSION = '1.11.0';

export const octoprintInterceptor: HttpInterceptorFn = (req, next) => {
  const config = inject(ConfigService);
  const setHeaders: Record<string, string> = {};
  if (!req.headers.has(VERSION_HEADER)) setHeaders[VERSION_HEADER] = API_VERSION;
  if (!SAFE_METHODS.has(req.method)) {
    const token = readCsrfToken(document.cookie, location, config.config.base);
    if (token) setHeaders['X-CSRF-Token'] = token;
  }
  return next(req.clone({ url: config.url(req.url), setHeaders }));
};

/**
 * OctoPrint names the cookie csrf_token_P<port>[_R|<prefix>]. Browsers share cookies between ports,
 * so with two printers on one host the exact name has to win.
 */
export function readCsrfToken(cookies: string, loc: { port: string; protocol: string }, base: string): string | null {
  const port = loc.port || (loc.protocol === 'https:' ? '443' : '80');
  const exact = `csrf_token_P${port}${base ? `_R${base.replaceAll('/', '|')}` : ''}`;
  const found = new Map<string, string>();
  for (const part of cookies.split(';')) {
    const [name, value = ''] = part.trim().split(/=(.*)/s);
    // Cookies of other apps on this host may not even be decodable, so look at the name first.
    if (name.startsWith('csrf_token')) found.set(decodeURIComponent(name), decodeURIComponent(value));
  }
  // The port differs behind some proxies; then any token is better than none.
  return found.get(exact) ?? found.values().next().value ?? null;
}
