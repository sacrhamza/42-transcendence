import { Component, inject } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { passwordRulesValidator } from '../../validators/password.validator';
import { LangSwitcher } from '../../design/lang-switcher/lang-switcher';
import { ThemeSwitcher } from '../../design/theme-switcher/theme-switcher';
import { TranslatePipe } from '@ngx-translate/core';
import { NotificationService } from '../../services/notification';
import { NotifyMessage } from '../../design/notify-message/notify-message';
import { Auth, LoginRequest } from '../../services/auth';

@Component({
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, LangSwitcher, ThemeSwitcher, TranslatePipe, NotifyMessage],
  selector: 'app-login',
  templateUrl: './login.html',
  styleUrl: './login.scss',
})
export class Login {

  private readonly auth = inject(Auth);
  private readonly router = inject(Router);
  public readonly notification = inject(NotificationService);
  
  private readonly loginForm = new FormGroup({
    email: new FormControl('', {
      nonNullable: true,
      validators: [
        Validators.required,
        Validators.email,
        Validators.minLength(10),
        Validators.maxLength(50),
        Validators.pattern(/^(?=[a-zA-Z0-9._%+-]*[a-zA-Z])[a-zA-Z0-9._%+-]+@(?=[a-zA-Z0-9.-]*[a-zA-Z])[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/)
      ]
    }),
    password: new FormControl('', {
      nonNullable: true,
      validators: [
        Validators.required,
        Validators.minLength(8),
        Validators.maxLength(20),
        passwordRulesValidator
      ]
    }),
  });
  onSubmit() {
    if (this.loginForm.valid) {
      const formValue = this.loginForm.getRawValue();

      const data: LoginRequest = {
        email: formValue.email,
        password: formValue.password
      };

      this.auth.login(data).subscribe({
        next: (response) => {
          this.notification.showSuccess(response.message);
          this.router.navigate(['/home']);
        },
        error: (error) => {
          this.notification.showError((error.error.message || 'An error occurred while logging in.'), 6000);
        }
      });
    }
    else
      this.notification.showError('Please fill in all fields correctly.', 6000);
  }

  onLoginWith42(): void {
    this.auth.loginWith42();
  }
}
