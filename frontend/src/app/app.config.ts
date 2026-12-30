import { provideHttpClient, withInterceptors, withXhr } from '@angular/common/http';
import { ApplicationConfig, inject, provideBrowserGlobalErrorListeners } from '@angular/core';
import { Router, provideRouter, withHashLocation, withNavigationErrorHandler } from '@angular/router';
import { errorInterceptor } from './core/interceptors/error.interceptor';
import { octoprintInterceptor } from './core/interceptors/octoprint.interceptor';

import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // XHR, not fetch: only XHR reports upload progress.
    provideHttpClient(withXhr(), withInterceptors([octoprintInterceptor, errorInterceptor])),
    provideRouter(
      routes,
      withHashLocation(),
      // After a plugin update an open tab asks for page files that are gone. A reload brings the new ones.
      // Not on the first page: if that fails, reloading would never end.
      withNavigationErrorHandler((e) => {
        if (inject(Router).navigated && /import|module/i.test(String(e.error))) {
          location.hash = e.url;
          location.reload();
        }
      })
    )
  ]
};
