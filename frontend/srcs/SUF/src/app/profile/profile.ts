import { Component, OnDestroy } from '@angular/core';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { imageFileValidator } from '../validators/image-file.validator';
import { passwordMatchValidator } from '../validators/password-match.validator';
import { passwordRulesValidator } from '../validators/password.validator';

@Component({
  imports: [ReactiveFormsModule, TranslatePipe],
  selector: 'app-profile',
  styleUrl: './profile.scss',
  templateUrl: './profile.html',
})
export class Profile implements OnDestroy {
  readonly photoForm = new FormGroup({
    photo: new FormControl<File | null>(null, {
      validators: [Validators.required, imageFileValidator],
    }),
  });

  readonly profileForm = new FormGroup({
    username: new FormControl('', {
      nonNullable: true,
      validators: [
        Validators.required,
        Validators.minLength(3),
        Validators.maxLength(30),
        Validators.pattern(/^(?=.*[A-Za-z])[A-Za-z0-9._@-]+$/),
      ],
    }),
    bio: new FormControl('', {
      nonNullable: true,
      validators: [Validators.minLength(5), Validators.maxLength(100)],
    }),
  });

  readonly passwordForm = new FormGroup({
    currentPassword: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(8), Validators.maxLength(30)],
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
    validators: [passwordMatchValidator],
  });

  readonly deleteAccountForm = new FormGroup({
    confirmation: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(/^DELETE$/)],
    }),
  });

  photoPreviewUrl = 'assets/testprofile.jpg';
  private photoPreviewObjectUrl: string | null = null;

  onPhotoSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;

    this.photoForm.controls.photo.setValue(file);
    this.photoForm.controls.photo.markAsTouched();

    if (this.photoPreviewObjectUrl) {
      URL.revokeObjectURL(this.photoPreviewObjectUrl);
      this.photoPreviewObjectUrl = null;
    }

    this.photoPreviewUrl = 'assets/testprofile.jpg';

    if (file && file.type.startsWith('image/')) {
      this.photoPreviewObjectUrl = URL.createObjectURL(file);
      this.photoPreviewUrl = this.photoPreviewObjectUrl;
    }
  }

  ngOnDestroy(): void {
    if (this.photoPreviewObjectUrl) {
      URL.revokeObjectURL(this.photoPreviewObjectUrl);
    }
  }
}
