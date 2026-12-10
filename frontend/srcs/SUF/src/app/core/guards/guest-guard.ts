import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { Auth } from '../../services/auth';

export const guestGuard: CanActivateFn = () => {
  const auth = inject(Auth);
  const router = inject(Router);

  return auth.checkAuth().pipe(
    map(authenticated =>
      authenticated
        ? router.createUrlTree(['/home'])
        : true
    ),
    catchError(() => of(true))
  );
};


