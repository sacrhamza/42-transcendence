import { Component, inject, OnInit } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Nav} from './nav/nav';
import { Sidebar } from './sidebar/sidebar';
import { NotifyMessage } from '../design/notify-message/notify-message';
import { UserService } from '../services/user-service';
import { Auth } from '../services/auth';

@Component({
  imports: [Nav, Sidebar, RouterOutlet, NotifyMessage],
  selector: 'app-home',
  styleUrl: './home.scss',
  templateUrl: './home.html',
})
export class Home implements OnInit {
  private readonly userService = inject(UserService);
  private readonly auth = inject(Auth);

  ngOnInit(): void {
    this.auth.checkAuth().subscribe({
      next: () => {
          this.userService.loadUserProfile();
      },
      error: () => {
        this.userService.clearUser();
      }
    });
  }
}



