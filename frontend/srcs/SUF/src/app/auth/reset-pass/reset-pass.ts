import { Component } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { LangSwitcher } from '../../design/lang-switcher/lang-switcher';
import { ThemeSwitcher } from '../../design/theme-switcher/theme-switcher';
import { passwordMatchValidator } from '../../validators/password-match.validator';
import { passwordRulesValidator } from '../../validators/password.validator';

@Component({
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, TranslatePipe, LangSwitcher, ThemeSwitcher],
  selector: 'app-reset-pass',
  styleUrl: './reset-pass.scss',
  templateUrl: './reset-pass.html',
})
export class ResetPass {
  readonly resetPassForm = new FormGroup({
    password: new FormControl('', {
      nonNullable: true,
      validators: [
        Validators.required,
        Validators.minLength(8),
        Validators.maxLength(20),
        passwordRulesValidator,
      ],
    }),
    confirmPassword: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
  }, {
    validators: [passwordMatchValidator],
  });

  onSubmit(): void {
    this.resetPassForm.markAllAsTouched();
  }
}
