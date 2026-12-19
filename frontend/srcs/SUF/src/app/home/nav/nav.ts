import { Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { LangSwitcher } from '../../design/lang-switcher/lang-switcher';
import { ThemeSwitcher } from '../../design/theme-switcher/theme-switcher';
import { SidebarService } from '../../services/sidebar-service';
import { UserService } from '../../services/user-service';
import { Auth } from '../../services/auth';
import { NotificationService } from '../../services/notification';

@Component({
  imports: [RouterLink, ThemeSwitcher, LangSwitcher],
  selector: 'app-nav',
  styleUrl: './nav.scss',
  templateUrl: './nav.html',
})
export class Nav {
  readonly sidebar = inject(SidebarService);
  readonly userService = inject(UserService);
  readonly auth = inject(Auth);
  readonly router = inject(Router);
  readonly notificationService = inject(NotificationService);

  logout(): void {
    this.auth.logout().subscribe({
      next: async (response) => {
        this.userService.clearUser();
        await this.router.navigate(['/login']);
        this.notificationService.showSuccess(response.message || 'Logged out successfully');
      },
      error: (error) => {
        this.notificationService.showError(error.error?.message || 'Logout failed');
      }
    });
  }
}
