import { Component, inject, OnDestroy, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { TranslateService } from '@ngx-translate/core';
import { Router } from '@angular/router';
import { imageFileValidator } from '../validators/image-file.validator';
import { passwordMatchValidator } from '../validators/password-match.validator';
import { passwordRulesValidator } from '../validators/password.validator';
import { ChangePasswordRequest, UpdateProfileRequest, UserService } from '../services/user-service';
import { ChatService } from '../services/chat-service';
import { NotificationService } from '../services/notification';
import { effect } from '@angular/core';

@Component({
  imports: [ReactiveFormsModule, TranslatePipe],
  selector: 'app-profile',
  styleUrl: './profile.scss',
  templateUrl: './profile.html',
})
export class Profile implements OnDestroy {
  readonly notification = inject(NotificationService);
  readonly translate = inject(TranslateService);
  readonly userService = inject(UserService);
  private readonly chatService = inject(ChatService);
  readonly router = inject(Router);

  readonly photoForm = new FormGroup({
    photo: new FormControl<File | null>(null, {
      validators: [Validators.required, imageFileValidator],
    }),
  });

  readonly profileForm = new FormGroup({
    username: new FormControl('', {
      nonNullable: true,
      validators: [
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

  readonly passwordForm = new FormGroup(
    {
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
    },
    {
      validators: [passwordMatchValidator],
    },
  );

  readonly deleteAccountForm = new FormGroup({
    confirmation: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(/^DELETE$/)],
    }),
  });

  readonly syncUsernameDisabled = effect(() => {
    const is42User = this.userService.userData()?.role === '42_user';
    const control = this.profileForm.controls.username;

    if (is42User && control.enabled) control.disable();
    else if (!is42User && control.disabled) control.enable();
  });

  onPhotoSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;

    this.photoForm.controls.photo.setValue(file);
    this.photoForm.controls.photo.markAsTouched();

    if (this.userService.photoPreviewObjectUrl()) {
      URL.revokeObjectURL(this.userService.photoPreviewObjectUrl()!);
      this.userService.photoPreviewObjectUrl.set(null);
    }

    this.userService.photoPreviewUrl.set(null);

    if (file && file.type.startsWith('image/')) {
      this.userService.photoPreviewObjectUrl.set(URL.createObjectURL(file));
      this.userService.photoPreviewUrl.set(this.userService.photoPreviewObjectUrl());
    }
  }

  ngOnDestroy(): void {
    if (this.userService.photoPreviewObjectUrl()) {
      URL.revokeObjectURL(this.userService.photoPreviewObjectUrl()!);
    }
  }

  onSubmitPhoto(): void {
    if (this.photoForm.valid) {
      const file = this.photoForm.controls.photo.value;
      if (file) {
        this.userService.uploadAvatar(file).subscribe({
          next: (response: any) => {
            this.notification.showSuccess(this.translate.instant('profile.notifications.photoUpdated'));
            if (this.userService.photoPreviewObjectUrl()) {
              URL.revokeObjectURL(this.userService.photoPreviewObjectUrl()!);
              this.userService.photoPreviewObjectUrl.set(null);
            }
            this.userService.photoPreviewUrl.set(response.profileImage);
            this.userService.userData.update((user) =>
              user ? { ...user, photoUrl: response.profileImage } : null,
            );
          },
          error: (error: any) => {
            this.notification.showError(
              error.error?.message || this.translate.instant('profile.notifications.photoUpdateFailed'),
              6000,
            );
          },
        });
      }
    }
  }

  onSubmitProfile(): void {
    if (this.profileForm.valid) {
      const data: { username?: string; bio?: string } = {};

      const username = this.profileForm.controls.username.value?.trim();
      const bio = this.profileForm.controls.bio.value?.trim();

      if (username) {
        data.username = username;
      }
      if (bio) {
        data.bio = bio;
      }

      this.userService.updateProfile(data).subscribe({
        next: () => {
          this.notification.showSuccess(this.translate.instant('profile.notifications.profileUpdated'));
          this.userService.userData.update((user) =>
            user
              ? {
                  ...user,
                  username: data.username ?? user.username,
                  bio: data.bio ?? user.bio,
                }
              : null,
          );
        },
        error: (error: any) => {
          this.notification.showError(
            error.error?.message || this.translate.instant('profile.notifications.profileUpdateFailed'),
            6000,
          );
        },
      });
    }
  }

  onSubmitPassword(): void {
    if (this.passwordForm.valid) {
      const data: ChangePasswordRequest = {
        currentPassword: this.passwordForm.getRawValue().currentPassword,
        newPassword: this.passwordForm.getRawValue().password,
      };
      this.userService.changePassword(data).subscribe({
        next: () => {
          this.notification.showSuccess(this.translate.instant('profile.notifications.passwordUpdated'));
        },
        error: (error: any) => {
          this.notification.showError(
            error.error?.message || this.translate.instant('profile.notifications.passwordUpdateFailed'),
            6000,
          );
        },
      });
    }
  }

  onSubmitDeleteAccount(): void {
    if (this.deleteAccountForm.valid) {
      this.userService.deleteAccount().subscribe({
        next: async () => {
          this.chatService.disconnect();
          this.userService.clearUser();
          await this.router.navigate(['/login']);
          this.notification.showSuccess(this.translate.instant('profile.notifications.accountDeleted'));
        },
        error: (error: any) => {
          this.notification.showError(
            error.error?.message || this.translate.instant('profile.notifications.accountDeleteFailed'),
            6000,
          );
        },
      });
    }
  }
}
