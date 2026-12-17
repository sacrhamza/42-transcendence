import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { SidebarService } from '../../services/sidebar-service';

@Component({
  imports: [RouterLink, RouterLinkActive, TranslatePipe],
  selector: 'app-sidebar',
  styleUrl: './sidebar.scss',
  templateUrl: './sidebar.html',
})
export class Sidebar {
  readonly sideBarService = inject(SidebarService);
}
