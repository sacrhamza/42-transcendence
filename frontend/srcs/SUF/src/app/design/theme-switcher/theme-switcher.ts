import { isPlatformBrowser } from '@angular/common';
import { Component, DOCUMENT, inject, PLATFORM_ID, signal } from '@angular/core';

export type Theme = 'light' | 'dark';

@Component({
  imports: [],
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
      const savedTheme = localStorage.getItem('app-theme');

      if (savedTheme === 'light' || savedTheme === 'dark') {
        this.setTheme(savedTheme);
      } else {
        this.setTheme('light');
      }
    }
  }

  setTheme(theme: Theme): void {
    this.currentTheme.set(theme);

    if (isPlatformBrowser(this.platformId)) {
      const root = this.document.documentElement;

      root.classList.remove('light-theme', 'dark-theme');
      root.classList.add(`${theme}-theme`);

      localStorage.setItem('app-theme', theme);
    }
  }

  toggleTheme(): void {
    const newTheme = this.currentTheme() === 'light' ? 'dark' : 'light';

    this.setTheme(newTheme);
  }
}
