import { DecimalPipe } from '@angular/common';
import { Component, computed, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Community } from '../../services/community-services';

@Component({
  imports: [DecimalPipe, FormsModule],
  selector: 'app-community-profile',
  styleUrl: './community-profile.scss',
  templateUrl: './community-profile.html',
})
export class CommunityProfile {
  readonly community = input.required<Community>();
  readonly back = output<void>();

  private readonly seed = Math.random().toString(36).slice(2);
  readonly bannerVersion = signal('9.x');
  readonly bannerUrl = computed(() =>
    `https://api.dicebear.com/${this.bannerVersion()}/shape-grid/svg` +
    `?seed=${this.community().id}-${this.seed}` +
    '&rowsVariant=rows02,rows03,rows04&rowsProbability=100' +
    '&shapeVariant=circle,square,hexagon,plus&shapeProbability=92' +
    '&backgroundColor=2347a8,244099,134f78&shapeColor=9ddfff,8bc6ff,bbacff,72efdc&scale=1.5'
  );
  readonly logoFailed = signal(false);

  readonly title = signal('');
  readonly body = signal('');
  readonly canPost = computed(() => !!this.title().trim() && !!this.body().trim());
  readonly previews = signal<{ title: string; body: string }[]>([]);

  submitPost(): void {
    if (!this.canPost()) return;

    const post = { title: this.title().trim(), body: this.body().trim() };
    this.previews.update(posts => [post, ...posts]);
    this.title.set('');
    this.body.set('');
  }
}
