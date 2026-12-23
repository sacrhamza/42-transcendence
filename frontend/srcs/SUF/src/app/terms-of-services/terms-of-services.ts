import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { LangSwitcher } from '../design/lang-switcher/lang-switcher';
import { ThemeSwitcher } from '../design/theme-switcher/theme-switcher';

@Component({
  imports: [RouterLink, TranslatePipe, LangSwitcher, ThemeSwitcher],
  selector: 'app-terms-of-services',
  styleUrl: './terms-of-services.scss',
  templateUrl: './terms-of-services.html',
})
export class TermsOfServices {}
