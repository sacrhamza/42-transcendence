import { Component, inject, OnInit } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { Nav} from './nav/nav';
import { Sidebar } from './sidebar/sidebar';
import { NotifyMessage } from '../design/notify-message/notify-message';
import { UserService } from '../services/user-service';
import { Auth } from '../services/auth';
import { ChatService } from '../services/chat-service';

@Component({
  imports: [Nav, Sidebar, RouterOutlet, RouterLink, TranslatePipe, NotifyMessage],
  selector: 'app-home',
  styleUrl: './home.scss',
  templateUrl: './home.html',
})
export class Home implements OnInit {
  private readonly userService = inject(UserService);
  private readonly auth = inject(Auth);
  private readonly chatService = inject(ChatService);

  ngOnInit(): void {
    this.auth.checkAuth().subscribe({
      next: (authenticated) => {
        if (!authenticated) {
          this.userService.clearUser();
          this.chatService.disconnect();
          return;
        }
        this.userService.loadUserProfile();
        this.chatService.connect();
      },
      error: () => {
        this.userService.clearUser();
        this.chatService.disconnect();
      }
    });
  }
}



