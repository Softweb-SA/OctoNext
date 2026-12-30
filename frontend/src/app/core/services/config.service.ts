import { Injectable } from '@angular/core';
import { APP_VERSION } from '../../version.generated';
import { OctonextConfig } from '../models/octonext-config.model';

@Injectable({ providedIn: 'root' })
export class ConfigService {
  readonly config: OctonextConfig = { version: APP_VERSION, base: '', ...readPageConfig() };

  /** Adds the reverse proxy prefix to a server path. */
  url(path: string): string {
    return path.startsWith('/') && !path.startsWith('//') ? this.config.base + path : path;
  }
}

// Written by octoprint_octonext/templates/octonext_ui.jinja2; missing on the dev server.
function readPageConfig(): Partial<OctonextConfig> {
  const text = document.getElementById('octonext-config')?.textContent;
  return text ? JSON.parse(text) : {};
}
