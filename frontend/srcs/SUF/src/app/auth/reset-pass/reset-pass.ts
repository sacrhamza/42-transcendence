import { Component, inject } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { LangSwitcher } from '../../design/lang-switcher/lang-switcher';
import { ThemeSwitcher } from '../../design/theme-switcher/theme-switcher';
import { passwordMatchValidator } from '../../validators/password-match.validator';
import { passwordRulesValidator } from '../../validators/password.validator';
import { ActivatedRoute } from '@angular/router';
import { Auth, ResetPassRequest } from '../../services/auth';
import { NotifyMessage } from '../../design/notify-message/notify-message';
import { NotificationService } from '../../services/notification';

@Component({
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    TranslatePipe,
    LangSwitcher,
    ThemeSwitcher,
    NotifyMessage,
  ],
  selector: 'app-reset-pass',
  styleUrl: './reset-pass.scss',
  templateUrl: './reset-pass.html',
})
export class ResetPass {
  private notification = inject(NotificationService);
  private auth = inject(Auth);
  private route = inject(ActivatedRoute);
  private translate = inject(TranslateService);
  readonly resetPassForm = new FormGroup(
    {
      password: new FormControl('', {
        nonNullable: true,
        validators: [
          Validators.required,
          Validators.minLength(8),
          Validators.maxLength(30),
          passwordRulesValidator,
        ],
      }),
      confirmPassword: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required],
      }),
    },
    {
      validators: [passwordMatchValidator],
    },
  );

  onSubmit(): void {
    if (this.resetPassForm.valid) {
      const data: ResetPassRequest = {
        token: this.route.snapshot.queryParamMap.get('token') || '',
        newPassword: this.resetPassForm.getRawValue().password,
      };
      this.auth.resetPass(data).subscribe({
        next: (response) => {
          this.notification.showSuccess(response.message);
        },
        error: (error) => {
          this.notification.showError(
            error.error?.message || this.translate.instant('resetPass.notifications.resetFailed'),
            6000,
          );
        },
      });
    }
  }
}
