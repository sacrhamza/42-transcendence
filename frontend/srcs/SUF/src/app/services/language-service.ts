import { isPlatformBrowser } from '@angular/common';
import { inject, PLATFORM_ID, Service, DOCUMENT} from '@angular/core';
import { TranslateService } from '@ngx-translate/core';

@Service()
export class LanguageService {
    private translate = inject(TranslateService);
  private platformId = inject(PLATFORM_ID);
  private document = inject(DOCUMENT);

  currentLanguage = 'en';

  readonly languages = ['en', 'fr', 'ar'];

  constructor() {
    let lang = 'en';

    if (isPlatformBrowser(this.platformId)) {
      lang = localStorage.getItem('language') || 'en';
    }

    this.changeLanguage(lang);
  }

  changeLanguage(lang: string): void {
    if (!this.languages.includes(lang))
      return;

    this.currentLanguage = lang;

    this.translate.use(lang);

    this.document.documentElement.lang = lang;
    this.document.documentElement.dir =
      lang === 'ar' ? 'rtl' : 'ltr';

    if (isPlatformBrowser(this.platformId)) {
      localStorage.setItem('language', lang);
      const secure = this.document.location.protocol === 'https:' ? '; Secure' : '';
      this.document.cookie = `lang=${lang}; Path=/; SameSite=Lax${secure}`;
    }
  }
}
