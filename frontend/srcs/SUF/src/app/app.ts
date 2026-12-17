import { Component, inject, OnInit } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { UserService } from './services/user-service';
import { Auth } from './services/auth';

@Component({
  imports: [RouterOutlet],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App implements OnInit {
  private readonly userService = inject(UserService);
  private readonly auth = inject(Auth);

  ngOnInit(): void {
    this.auth.checkAuth().subscribe({
      next: (isAuthenticated) => {
        if (isAuthenticated)
          this.userService.loadUserProfile();
        else
          this.userService.clearUser();
      },
      error: () => {
        this.userService.clearUser();
      }
    });
  }
}
