import { Component, inject } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { LangSwitcher } from '../../design/lang-switcher/lang-switcher';
import { ThemeSwitcher } from '../../design/theme-switcher/theme-switcher';
import { passwordMatchValidator, usernameInPasswordValidator } from '../../validators/password-match.validator';
import { passwordRulesValidator } from '../../validators/password.validator';
import { Auth, RegisterRequest } from '../../services/auth';
import { NotifyMessage } from '../../design/notify-message/notify-message';
import { NotificationService } from '../../services/notification';

@Component({
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, TranslatePipe, LangSwitcher, ThemeSwitcher, NotifyMessage],
  selector: 'app-register',
  styleUrl: './register.scss',
  templateUrl: './register.html',
})
export class Register {
  private readonly auth = inject(Auth);
  private readonly translate = inject(TranslateService);
  public readonly notification = inject(NotificationService);
  readonly registerForm = new FormGroup({
    username: new FormControl('', {
      nonNullable: true,
      validators: [
        Validators.required,
        Validators.minLength(3),
        Validators.maxLength(30),
        Validators.pattern(/^[a-zA-Z]+[_-]?[A-Za-z0-9]+$/),
      ],
    }),
    email: new FormControl('', {
      nonNullable: true,
      validators: [
        Validators.required,
        Validators.email,
        Validators.minLength(10),
        Validators.maxLength(50),
        Validators.pattern(/^(?=[a-zA-Z0-9._%+-]*[a-zA-Z])[a-zA-Z0-9._%+-]+@(?=[a-zA-Z0-9.-]*[a-zA-Z])[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/),
      ],
    }),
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
  }, {
    validators: [passwordMatchValidator, usernameInPasswordValidator],
  });

  onSubmit(): void {
    if (this.registerForm.valid) {
      const formValue = this.registerForm.getRawValue();

      const data: RegisterRequest = {
        username: formValue.username,
        email: formValue.email,
        password: formValue.password
      };
      this.auth.register(data).subscribe({
        next: (response) => {
          this.notification.showSuccess(response.message);
        },
        error: (error) => {
          this.notification.showError(
            error.error?.message || this.translate.instant('register.notifications.registerFailed'),
            6000,
          );
        }
      });
    }
    else
      this.notification.showError(this.translate.instant('login.notifications.fillForm'), 6000);
  }
  
  onLoginWith42(): void {
    this.auth.loginWith42();
  }
}
