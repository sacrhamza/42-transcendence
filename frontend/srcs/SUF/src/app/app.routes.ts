import { Routes } from '@angular/router';
import { Login } from './auth/login/login';
import { Register } from './auth/register/register';
import { ForgetPass } from './auth/forget-pass/forget-pass';
import { ResetPass } from './auth/reset-pass/reset-pass';
import { authGuard } from './core/guards/auth-guard';
import { VerifyEmail } from './auth/verify-email/verify-email';
import { Home } from './home/home';
import { guestGuard } from './core/guards/guest-guard';
import { Community } from './community/community';
import { Friends } from './friends/friends';
import { Messages } from './messages/messages';
import { Profile } from './profile/profile';
import { FriendsRequests } from './friends/friends-requests/friends-requests';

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
    // canActivate: [authGuard],
    children: [
      { path: 'home', component: Home },
      {
        path: 'community',
        component: Home,
        children: [{ path: '', component: Community }],
      },
      {
        path: 'friends',
        component: Home,
        children: [{ path: '', component: Friends }],
      },
      {
        path: 'messages',
        component: Home,
        children: [{ path: '', component: Messages }],
      },
      {
        path: 'profile',
        component: Home,
        children: [{ path: '', component: Profile }],
      },
       {
        path: 'friends-requests',
        component: Home,
        children: [{ path: '', component: FriendsRequests }],
      },
    ]
  },
];
