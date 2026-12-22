import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import {
  catchError,
  finalize,
  map,
  Observable,
  of,
  shareReplay,
  switchMap,
  throwError,
} from 'rxjs';

@Service()
export class Auth {
  private readonly http = inject(HttpClient);
  private readonly authUrl = '/api/auth';

  register(data: RegisterRequest): Observable<Response> {
    return this.http.post<Response>(
      `${this.authUrl}/register`,
      data,
      { withCredentials: true },
    );
  }

  login(data: LoginRequest): Observable<Response> {
    return this.http.post<Response>(
      `${this.authUrl}/login`,
      data,
      { withCredentials: true },
    );
  }

  forgetPass(data: ForgetPassRequest): Observable<Response> {
    return this.http.post<Response>(
      `${this.authUrl}/forgot-password`,
      data,
      { withCredentials: true },
    );
  }

  resetPass(data: ResetPassRequest): Observable<Response> {
    return this.http.post<Response>(
      `${this.authUrl}/reset-password`,
      data,
      { withCredentials: true },
    );
  }

  verifyEmail(data: VerifyEmailRequest): Observable<Response> {
    return this.http.post<Response>(
      `${this.authUrl}/verify-email`,
      data,
      { withCredentials: true },
    );
  }

  logout(): Observable<Response> {
    return this.http.post<Response>(
      `${this.authUrl}/logout`,
      {},
      { withCredentials: true },
    );
  }

  loginWith42(): void {
    window.location.href = `${this.authUrl}/42`;
  }

  checkAuth(): Observable<boolean> {
    return this.http.get(`${this.authUrl}/me`, {
      withCredentials: true
    }).pipe(
      map(() => true),
      catchError(error => {
        if (error.status !== 401) {
          return throwError(() => error);
        }

        return this.refreshToken().pipe(
          switchMap(refreshed => {
            if (!refreshed) {
              return of(false);
            }

            return this.http.get(`${this.authUrl}/me`, {
              withCredentials: true,
            }).pipe(
              map(() => true),
              catchError(retryError =>
                retryError.status === 401 ? of(false) : throwError(() => retryError)
              )
            );
          })
        );
      })
    );
  }

  private refreshInFlight?: Observable<boolean>;

  refreshToken(): Observable<boolean> {
    return this.refreshInFlight ??= this.http.post(
      `${this.authUrl}/refresh`,
      {},
      { withCredentials: true }
    ).pipe(
      map(() => true),
      catchError(() => of(false)),
      finalize(() => this.refreshInFlight = undefined),
      shareReplay({ bufferSize: 1, refCount: false })
    );
  }
}

export interface RegisterRequest {
  username: string;
  email: string;
  password: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface ForgetPassRequest {
  email: string;
}

export interface ResetPassRequest {
  token: string;
  newPassword: string;
}

export interface VerifyEmailRequest {
  token: string;
}

export interface Response {
  statusCode: number;
  error: string;
  message: string;
}
