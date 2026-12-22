import { DatePipe } from '@angular/common';
import { Component, DestroyRef, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NotificationService } from '../../services/notification';
import { PostService } from '../../services/post-service';
import type { DiscussionPost, VoteSummary } from '../../services/post-service';
import { PostComments } from './post-comments/post-comments';

@Component({
  imports: [DatePipe, PostComments],
  selector: 'app-post-card',
  styleUrl: './post-card.scss',
  templateUrl: './post-card.html',
})
export class PostCard {
  private readonly postService = inject(PostService);
  private readonly notificationService = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);

  readonly post = input.required<DiscussionPost>();
  readonly commentCount = input(0);
  readonly voteSummary = signal<VoteSummary | null>(null);
  readonly activeVote = computed(() => {
    const vote = this.voteSummary();
    return vote?.ugc_id === this.post().ugc_id ? vote : null;
  });
  readonly score = computed(() => this.activeVote()?.score ?? this.post().score);
  readonly isVoting = signal(false);

  readonly commentsOpen = signal(false);
  private readonly commentCountOverride = signal<number | null>(null);
  readonly displayedCommentCount = computed(
    () => this.commentCountOverride() ?? this.commentCount(),
  );

  upvote(): void {
    this.vote(true);
  }

  downvote(): void {
    this.vote(false);
  }

  toggleComments(): void {
    this.commentsOpen.update((open) => !open);
  }

  onCommentCountChanged(count: number): void {
    this.commentCountOverride.set(Math.max(this.displayedCommentCount(), count));
  }

  private vote(up: boolean): void {
    if (this.isVoting()) return;

    const post = this.post();
    const currentVote = this.activeVote();
    const request =
      currentVote?.user_vote === up
        ? this.postService.removeVote(post.ugc_id)
        : this.postService.setVote(post.ugc_id, up);

    this.isVoting.set(true);
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (summary) => {
        if (this.post().ugc_id === post.ugc_id) {
          this.voteSummary.set(summary);
        }
        this.isVoting.set(false);
      },
      error: (error) => {
        this.isVoting.set(false);
        this.notificationService.showError(
          error.error?.detail || error.error?.message || 'Failed to update vote',
        );
      },
    });
  }
}
