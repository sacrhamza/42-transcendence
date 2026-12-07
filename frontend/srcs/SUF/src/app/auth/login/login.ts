import { Component } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { passwordRulesValidator } from '../../validators/password.validator';
import { LangSwitcher } from '../../design/lang-switcher/lang-switcher';
import { ThemeSwitcher } from '../../design/theme-switcher/theme-switcher';
import { TranslatePipe } from '@ngx-translate/core';

@Component({
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, LangSwitcher, ThemeSwitcher, TranslatePipe],
  selector: 'app-login',
  templateUrl: './login.html',
  styleUrl: './login.scss',
})
export class Login {
  readonly loginForm = new FormGroup({
    email: new FormControl('', {
      nonNullable: true,
      validators: [
        Validators.required,
        Validators.email,
        Validators.minLength(10),
        Validators.maxLength(50),
        Validators.pattern(/^(?=[a-zA-Z0-9._%+-]*[a-zA-Z])[a-zA-Z0-9._%+-]+@(?=[a-zA-Z0-9.-]*[a-zA-Z])[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/)
      ]}),
    password: new FormControl('', {
      nonNullable: true,
      validators: [
        Validators.required,
        Validators.minLength(8),
        Validators.maxLength(20),
        passwordRulesValidator
      ]}),
  });
}
