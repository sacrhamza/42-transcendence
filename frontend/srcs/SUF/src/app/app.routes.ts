import { Routes } from '@angular/router';
import { Login } from './auth/login/login';
import { Register } from './auth/register/register';
import { ForgetPass } from './auth/forget-pass/forget-pass';
import { ResetPass } from './auth/reset-pass/reset-pass';
import { authGuard } from './core/guards/auth-guard';

export const routes: Routes = [
  { path: '', component: Login },
  { path: 'login', component: Login },
  { path: 'register', component: Register },
  { path: 'forget-pass', component: ForgetPass },
  { path: 'reset-pass', component: ResetPass },
  // { 
  //   canActivate: [authGuard], 
  //   children: [
  //     // { path: 'home', component: Home }
  //   ]
  // },
];
