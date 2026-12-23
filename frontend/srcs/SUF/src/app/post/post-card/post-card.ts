import { DatePipe } from '@angular/common';
import { Component, DestroyRef, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { NotificationService } from '../../services/notification';
import { PostService } from '../../services/post-service';
import type { DiscussionPost, VoteSummary } from '../../services/post-service';
import { resolveAvatarUrl } from '../../core/utils/image-url';
import { PostComments } from './post-comments/post-comments';

@Component({
  imports: [DatePipe, PostComments, TranslatePipe],
  selector: 'app-post-card',
  styleUrl: './post-card.scss',
  templateUrl: './post-card.html',
})
export class PostCard {
  private readonly postService = inject(PostService);
  private readonly notificationService = inject(NotificationService);
  private readonly translate = inject(TranslateService);
  private readonly destroyRef = inject(DestroyRef);

  readonly post = input.required<DiscussionPost>();
  readonly commentCount = input(0);
  readonly voteSummary = signal<VoteSummary | null>(null);
  readonly activeVote = computed(() => {
    const vote = this.voteSummary();
    return vote?.ugc_id === this.post().ugc_id ? vote : null;
  });
  readonly currentUserVote = computed<boolean | null>(() => {
    const vote = this.activeVote();
    return vote ? vote.user_vote : (this.post().user_vote ?? null);
  });
  readonly score = computed(() => this.activeVote()?.score ?? this.post().score);
  readonly failedAvatarUrl = signal<string | null>(null);
  readonly authorAvatarUrl = computed(() => {
    const url = resolveAvatarUrl(this.post().author.profile_image);
    return url && url !== this.failedAvatarUrl() ? url : null;
  });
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

  onCommentCreated(): void {
    this.commentCountOverride.set(this.displayedCommentCount() + 1);
  }

  private vote(up: boolean): void {
    if (this.isVoting()) return;

    const post = this.post();
    const request =
      this.currentUserVote() === up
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
          error.error?.detail ||
            error.error?.message ||
            this.translate.instant('posts.voteFailed'),
        );
      },
    });
  }
}
