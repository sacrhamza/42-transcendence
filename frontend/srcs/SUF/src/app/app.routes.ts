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
    path: 'terms',
    loadComponent: () =>
      import('./terms-of-services/terms-of-services').then((module) => module.TermsOfServices),
  },
  {
    path: 'privacy',
    loadComponent: () => import('./privacy/privacy').then((module) => module.Privacy),
  },
  {
    path: '',
    canActivate: [authGuard],
    children: [
      {
        path: 'home',
        component: Home,
        children: [
          {
            path: '',
            loadComponent: () =>
              import('./home/home-feed/home-feed').then((module) => module.HomeFeed),
          },
        ],
      },
      {
        path: 'community',
        component: Home,
        children: [
          { path: '', pathMatch: 'full', redirectTo: 'subscribed' },
          {
            // Keep the same Community instance when switching tabs.
            matcher: (segments) => {
              const [view] = segments;
              if (segments.length !== 1 || !['subscribed', 'mine'].includes(view.path)) {
                return null;
              }
              return { consumed: segments, posParams: { view } };
            },
            loadComponent: () => import('./community/community').then((module) => module.Community),
          },
          {
            path: ':id',
            loadComponent: () =>
              import('./community/community-profile/community-profile').then(
                (module) => module.CommunityProfile,
              ),
          },
        ],
      },
      {
        path: 'friends',
        component: Home,
        children: [
          {
            path: '',
            loadComponent: () => import('./friends/friends').then((module) => module.Friends),
          },
        ],
      },
      {
        path: 'messages',
        component: Home,
        children: [
          {
            path: '',
            loadComponent: () => import('./messages/messages').then((module) => module.Messages),
          },
        ],
      },
      {
        path: 'profile',
        component: Home,
        children: [
          {
            path: '',
            loadComponent: () => import('./profile/profile').then((module) => module.Profile),
          },
          {
            path: ':id',
            loadComponent: () =>
              import('./profile/user-profile/user-profile').then((module) => module.UserProfile),
          },
        ],
      },
       {
        path: 'friends-requests',
        component: Home,
        children: [
          {
            path: '',
            loadComponent: () =>
              import('./friends/friends-requests/friends-requests').then(
                (module) => module.FriendsRequests,
              ),
          },
        ],
      },
    ]
  },
  {
    path: '**',
    redirectTo: 'home',
  },
];
