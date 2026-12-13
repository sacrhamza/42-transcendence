import { Routes } from '@angular/router';
import { Login } from './auth/login/login';
import { Register } from './auth/register/register';
import { ForgetPass } from './auth/forget-pass/forget-pass';
import { ResetPass } from './auth/reset-pass/reset-pass';
import { authGuard } from './core/guards/auth-guard';
import { VerifyEmail } from './auth/verify-email/verify-email';
import { Home } from './home/home';
import { guestGuard } from './core/guards/guest-guard';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    redirectTo: 'home',
  },
  {
    path: 'login',
    component: Login,
    canActivate: [guestGuard],
  },
  {
    path: 'register',
    component: Register,
    canActivate: [guestGuard],
  },
  {
    path: 'forgot-password',
    component: ForgetPass,
    canActivate: [guestGuard],
  },
  {
    path: 'reset-password',
    component: ResetPass,
    canActivate: [guestGuard],
  },
  {
    path: 'verify-email',
    component: VerifyEmail,
    canActivate: [guestGuard],
  },
  { 
    path: '',
    canActivate: [authGuard], 
    children: [
      { path: 'home', component: Home }
    ]
  },
];
