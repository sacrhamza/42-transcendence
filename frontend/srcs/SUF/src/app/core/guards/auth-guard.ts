import { CanActivateFn, Router } from '@angular/router';
import { Auth } from '../../services/auth';
import { inject } from '@angular/core/primitives/di';
import { map } from 'rxjs/internal/operators/map';

export const authGuard: CanActivateFn = (route, state) => {
  const authService = inject(Auth);
  const router = inject(Router);

  return authService.checkAuth().pipe(
    map(isAuthenticated => {
      return isAuthenticated
        ? true
        : router.createUrlTree(['/login']);
    })
  );
};
