import { AbstractControl, ValidationErrors } from '@angular/forms';

export function passwordRulesValidator(
  control: AbstractControl
): ValidationErrors | null {

  const value: string = control.value || '';

  const errors: ValidationErrors = {};

  // At least one uppercase letter
  if (!/[A-Z]/.test(value)) {
    errors['uppercase'] = true;
  }

  // At least one lowercase letter
  if (!/[a-z]/.test(value)) {
    errors['lowercase'] = true;
  }

  // At least one number
  if (!/[0-9]/.test(value)) {
    errors['number'] = true;
  }

  // At least one special character: . - _ @
  if (!/[.\-_@]/.test(value)) {
    errors['specialChar'] = true;
  }

  return Object.keys(errors).length > 0 ? errors : null;
}
