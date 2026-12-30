import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { ConfigService } from '../services/config.service';

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const config = inject(ConfigService);
  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      // OctoPrint shows its login page and returns here afterwards.
      if (error.status === 401) window.location.assign(config.url('/?octonext=1'));
      return throwError(() => error);
    })
  );
};
