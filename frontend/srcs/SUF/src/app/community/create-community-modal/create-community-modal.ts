import { Component, effect, input, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Community } from '../../services/community-services';

export type CommunityModalState = Community | 'create' | null;

export interface CommunityDraft {
  name: string;
  description: string;
  image: string;
  bannerImage: string;
}

@Component({
  selector: 'app-create-community-modal',
  imports: [ReactiveFormsModule],
  templateUrl: './create-community-modal.html',
  styleUrl: './create-community-modal.scss',
})
export class CreateCommunityModal {
  readonly community = input<Community | null>(null);
  readonly onClosed = input.required<(state: CommunityModalState) => void>();
  readonly onCreated = input.required<(draft: CommunityDraft) => void>();

  readonly communityForm = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(/\S/), Validators.maxLength(60)],
    }),
    description: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(/\S/), Validators.maxLength(300)],
    }),
  });
  readonly image = signal('');
  readonly bannerImage = signal('');
  readonly error = signal('');

  constructor() {
    effect(() => {
      const community = this.community();
      this.communityForm.reset({
        name: community?.name ?? '',
        description: community?.description ?? '',
      });
      this.image.set(community?.image ?? '');
      this.bannerImage.set(community?.banner_image ?? '');
      this.error.set('');
    });
  }

  pick(event: Event, field: 'image' | 'bannerImage'): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      this.error.set('Choose a valid image file.');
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
      this.error.set('Add a name and description to continue.');
      return;
    }

    const { name, description } = this.communityForm.getRawValue();
    this.onCreated()({
      name: name.trim(),
      description: description.trim(),
      image: this.image() || 'assets/images/default-community.png',
      bannerImage: this.bannerImage(),
    });
  }
}
