import { AbstractControl, ValidationErrors } from '@angular/forms';

export function imageFileValidator(control: AbstractControl): ValidationErrors | null {
  const file = control.value;

  if (file === null || file === undefined) {
    return null;
  }

  if (typeof file !== 'object' || !('type' in file) || typeof file.type !== 'string') {
    return { imageOnly: true };
  }

  return file.type.startsWith('image/') ? null : { imageOnly: true };
}
