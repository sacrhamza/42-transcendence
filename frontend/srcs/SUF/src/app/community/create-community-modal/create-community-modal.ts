import { Component, effect, inject, input, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Community } from '../../services/community-services';
import { resolveCommunityImageUrl } from '../../core/utils/image-url';

export type CommunityModalState = Community | 'create' | null;

export interface CommunityDraft {
  name: string;
  description: string;
  image?: string;
}

@Component({
  selector: 'app-create-community-modal',
  imports: [ReactiveFormsModule, TranslatePipe],
  templateUrl: './create-community-modal.html',
  styleUrl: './create-community-modal.scss',
})
export class CreateCommunityModal {
  private readonly translate = inject(TranslateService);
  readonly community = input<Community | null>(null);
  readonly onClosed = input.required<(state: CommunityModalState) => void>();
  readonly onCreated = input.required<(draft: CommunityDraft) => void>();

  readonly communityForm = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [
        Validators.required,
        Validators.minLength(3),
        Validators.maxLength(100),
        Validators.pattern(/^[A-Za-z0-9][A-Za-z0-9_]*$/),
      ],
    }),
    description: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(/\S/), Validators.maxLength(2000)],
    }),
  });
  readonly image = signal('');
  readonly error = signal('');

  constructor() {
    effect(() => {
      const community = this.community();
      this.communityForm.reset({
        name: community?.name ?? '',
        description: community?.description ?? '',
      });
      this.image.set(resolveCommunityImageUrl(community?.image) ?? '');
      this.error.set('');
    });
  }

  pick(event: Event, field: 'image'): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      this.error.set(this.translate.instant('community.modal.invalidImage'));
      return;
    }

    const reader = new FileReader();
    reader.onload = () => this[field].set(String(reader.result ?? ''));
    reader.readAsDataURL(file);
    this.error.set('');
  }

  close(): void {
    this.onClosed()(null);
  }

  submit(): void {
    if (this.communityForm.invalid) {
      this.communityForm.markAllAsTouched();
      this.error.set(this.translate.instant('community.modal.missingFields'));
      return;
    }

    const { name, description } = this.communityForm.getRawValue();
    this.onCreated()({
      name: name.trim(),
      description: description.trim(),
      image: this.image() || undefined,
    });
  }
}
