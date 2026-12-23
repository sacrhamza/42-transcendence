import { AbstractControl, ValidationErrors } from '@angular/forms';

const ALLOWED_AVATAR_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_AVATAR_BYTES = 2 * 1024 * 1024;

export function imageFileValidator(control: AbstractControl): ValidationErrors | null {
  const file = control.value;

  if (file === null || file === undefined) {
    return null;
  }

  if (typeof file !== 'object' || !('type' in file) || typeof file.type !== 'string') {
    return { imageOnly: true };
  }

  if (!ALLOWED_AVATAR_MIME_TYPES.has(file.type)) {
    return { imageOnly: true };
  }

  if ('size' in file && typeof file.size === 'number' && file.size > MAX_AVATAR_BYTES) {
    return { maxSize: true };
  }

  return null;
}
