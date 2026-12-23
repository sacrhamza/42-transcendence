import { AbstractControl, ValidationErrors } from '@angular/forms';

export function passwordMatchValidator(control: AbstractControl): ValidationErrors | null {
  const password = control.get('password')?.value;
  const confirmPassword = control.get('confirmPassword')?.value;

  if (!password || !confirmPassword || password === confirmPassword) {
    return null;
  }

  return { passwordMismatch: true };
}

export function usernameInPasswordValidator(control: AbstractControl): ValidationErrors | null {
  const username: string = control.get('username')?.value || '';
  const password: string = control.get('password')?.value || '';

  if (!username || !password) {
    return null;
  }

  return password.toLocaleLowerCase().includes(username.toLocaleLowerCase())
    ? { passwordContainsUsername: true }
    : null;
}
