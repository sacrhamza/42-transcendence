import { Component, inject, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Auth, VerifyEmailRequest } from '../../services/auth';
import { NotificationService } from '../../services/notification';

@Component({
  imports: [],
  selector: 'app-verify-email',
  styleUrl: './verify-email.scss',
  templateUrl: './verify-email.html',
})
export class VerifyEmail implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private auth = inject(Auth);
  private readonly notification = inject(NotificationService);

  ngOnInit() {
    const data: VerifyEmailRequest =
    {
      token : this.route.snapshot.queryParamMap.get('token') || ''
    }
    this.auth.verifyEmail(data).subscribe({
      next: async () => {
        await this.router.navigate(['/login']);
        this.notification.showSuccess('Email verified successfully.');
      },
      error: async () => {
        await this.router.navigate(['/register']);
        this.notification.showError('Try Register again verification failed.');
      }
    });
  }
}
