import { Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { LangSwitcher } from '../../design/lang-switcher/lang-switcher';
import { ThemeSwitcher } from '../../design/theme-switcher/theme-switcher';
import { SidebarService } from '../../services/sidebar-service';
import { UserService } from '../../services/user-service';
import { Auth } from '../../services/auth';
import { ChatService } from '../../services/chat-service';
import { NotificationService } from '../../services/notification';

@Component({
  imports: [RouterLink, ThemeSwitcher, LangSwitcher, TranslatePipe],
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
  private readonly chatService = inject(ChatService);
  private readonly translate = inject(TranslateService);

  logout(): void {
    this.chatService.disconnect();
    this.auth.logout().subscribe({
      next: async (response) => {
        this.userService.clearUser();
        await this.router.navigate(['/login']);
        this.notificationService.showSuccess(
          response.message || this.translate.instant('nav.logoutSuccess'),
        );
      },
      error: (error) => {
        this.notificationService.showError(
          error.error?.message || this.translate.instant('nav.logoutFailed'),
        );
      }
    });
  }
}
