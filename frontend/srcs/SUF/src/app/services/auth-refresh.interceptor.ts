import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';
import { Auth } from './auth';

const protectedApi = /^\/api\/(?:user|friends|communities|posts|comments|chat|ugc)(?:\/|$)/;

export const authRefreshInterceptor: HttpInterceptorFn = (request, next) => {
  const path = request.url.split(/[?#]/, 1)[0];
  if (!protectedApi.test(path)) {
    return next(request);
  }

  const auth = inject(Auth);
  return next(request).pipe(
    catchError(error => {
      if (error.status !== 401) {
        return throwError(() => error);
      }

      return auth.refreshToken().pipe(
        switchMap(refreshed => refreshed ? next(request) : throwError(() => error))
      );
    })
  );
};
