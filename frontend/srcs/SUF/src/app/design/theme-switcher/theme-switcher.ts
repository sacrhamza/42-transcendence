import { isPlatformBrowser } from '@angular/common';
import { Component, DOCUMENT, inject, PLATFORM_ID, signal } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

export type Theme = 'light' | 'dark';

export function applySavedTheme(document: Document): Theme {
  const savedTheme = localStorage.getItem('app-theme');
  const theme = savedTheme === 'dark' ? 'dark' : 'light';
  applyTheme(document, theme);
  localStorage.setItem('app-theme', theme);
  return theme;
}

function applyTheme(document: Document, theme: Theme): void {
  const root = document.documentElement;
  root.classList.remove('light-theme', 'dark-theme');
  root.classList.add(`${theme}-theme`);
}

@Component({
  imports: [TranslatePipe],
  standalone: true,
  selector: 'app-theme-switcher',
  styleUrl: './theme-switcher.scss',
  templateUrl: './theme-switcher.html',
})
export class ThemeSwitcher {

  private document = inject(DOCUMENT);
  private platformId = inject(PLATFORM_ID);

  currentTheme = signal<Theme>('light');

  constructor() {
    if (isPlatformBrowser(this.platformId)) {
      this.currentTheme.set(applySavedTheme(this.document));
    }
  }

  setTheme(theme: Theme): void {
    this.currentTheme.set(theme);

    if (isPlatformBrowser(this.platformId)) {
      applyTheme(this.document, theme);
      localStorage.setItem('app-theme', theme);
    }
  }

  toggleTheme(): void {
    const newTheme = this.currentTheme() === 'light' ? 'dark' : 'light';

    this.setTheme(newTheme);
  }
}
