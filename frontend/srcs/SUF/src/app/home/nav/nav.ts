import { Component, inject} from '@angular/core';
import { RouterLink } from '@angular/router';
import { LangSwitcher } from '../../design/lang-switcher/lang-switcher';
import { ThemeSwitcher } from '../../design/theme-switcher/theme-switcher';
import { SidebarService } from '../../services/sidebar-service';
import {UserService} from '../../services/user-service';

@Component({
  imports: [RouterLink, ThemeSwitcher, LangSwitcher],
  selector: 'app-nav',
  styleUrl: './nav.scss',
  templateUrl: './nav.html',
})
export class Nav {
  readonly sidebar = inject(SidebarService);
  readonly userService = inject(UserService);
}
