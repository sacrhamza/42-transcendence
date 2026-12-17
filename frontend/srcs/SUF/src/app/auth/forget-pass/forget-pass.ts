import { Component, inject } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { LangSwitcher } from '../../design/lang-switcher/lang-switcher';
import { ThemeSwitcher } from '../../design/theme-switcher/theme-switcher';
import { Auth, ForgetPassRequest } from '../../services/auth';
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
  selector: 'app-forget-pass',
  styleUrl: './forget-pass.scss',
  templateUrl: './forget-pass.html',
})
export class ForgetPass {
  private auth = inject(Auth);
  private notification = inject(NotificationService);

  readonly forgetPassForm = new FormGroup({
    email: new FormControl('', {
      nonNullable: true,
      validators: [
        Validators.required,
        Validators.email,
        Validators.minLength(10),
        Validators.maxLength(50),
        Validators.pattern(
          /^(?=[a-zA-Z0-9._%+-]*[a-zA-Z])[a-zA-Z0-9._%+-]+@(?=[a-zA-Z0-9.-]*[a-zA-Z])[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/,
        ),
      ],
    }),
  });

  onSubmit(): void {
    if (this.forgetPassForm.valid) {
      const data: ForgetPassRequest = {
        email: this.forgetPassForm.getRawValue().email,
      };

      this.auth.forgetPass(data).subscribe({
        next: (response) => {
          this.notification.showSuccess(response.message);
        },
        error: (error) => {
          this.notification.showError((error.error.message || 'An error occurred while requesting a password reset.'), 6000);
        },
      });
    }
  }
}
