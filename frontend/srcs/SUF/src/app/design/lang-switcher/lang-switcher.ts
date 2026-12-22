import { Component, inject } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { LanguageService } from '../../services/language-service';

@Component({
  imports: [TranslatePipe],
  standalone: true,
  selector: 'app-lang-switcher',
  styleUrl: './lang-switcher.scss',
  templateUrl: './lang-switcher.html',
})
export class LangSwitcher {
  readonly languageService = inject(LanguageService);
  
  changeLanguage(lang: string): void {
    this.languageService.changeLanguage(lang);
  }
}
