import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { SidebarService } from '../../services/sidebar-service';
import { ChatService } from '../../services/chat-service';
import { LangSwitcher } from '../../design/lang-switcher/lang-switcher';


@Component({
  imports: [RouterLink, RouterLinkActive, TranslatePipe, LangSwitcher],
  selector: 'app-sidebar',
  styleUrl: './sidebar.scss',
  templateUrl: './sidebar.html',
})
export class Sidebar {
  readonly sideBarService = inject(SidebarService);
  readonly chatService = inject(ChatService);
}
