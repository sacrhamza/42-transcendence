import { isPlatformBrowser } from '@angular/common';
import { HttpInterceptorFn } from '@angular/common/http';
import { inject, PLATFORM_ID } from '@angular/core';

const supportedLanguages = ['en', 'fr', 'ar'];

export const languageCookieInterceptor: HttpInterceptorFn = (request, next) => {
  const platformId = inject(PLATFORM_ID);

  if (!isPlatformBrowser(platformId) || !request.url.startsWith('/api/')) {
    return next(request);
  }

  const language = localStorage.getItem('language') || 'en';
  const safeLanguage = supportedLanguages.includes(language) ? language : 'en';
  const secure = location.protocol === 'https:' ? '; Secure' : '';

  document.cookie = `lang=${safeLanguage}; Path=/; SameSite=Lax${secure}`;

  return next(request.clone({ withCredentials: true }));
};
