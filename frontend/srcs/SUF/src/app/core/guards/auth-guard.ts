import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { Auth } from '../../services/auth';

export const authGuard: CanActivateFn = () => {
  const auth = inject(Auth);
  const router = inject(Router);

  return auth.checkAuth().pipe(
    map(authenticated =>
      authenticated ? true : router.createUrlTree(['/login'])
    ),
    catchError(() => of(router.createUrlTree(['/login'])))
  );
};
