import { Component, DestroyRef, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { NotificationService } from '../../../../services/notification';
import { PostService } from '../../../../services/post-service';
import type { PostComment, VoteSummary } from '../../../../services/post-service';
import { resolveAvatarUrl } from '../../../../core/utils/image-url';

@Component({
  imports: [TranslatePipe],
  selector: 'app-post-comment-card',
  templateUrl: './post-comment-card.html',
})
export class PostCommentCard {
  private readonly postService = inject(PostService);
  private readonly notificationService = inject(NotificationService);
  private readonly translate = inject(TranslateService);
  private readonly destroyRef = inject(DestroyRef);

  readonly comment = input.required<PostComment>();
  readonly now = input(Date.now());
  readonly voteSummary = signal<VoteSummary | null>(null);
  readonly activeVote = computed(() => {
    const vote = this.voteSummary();
    return vote?.ugc_id === this.comment().ugc_id ? vote : null;
  });
  readonly currentUserVote = computed<boolean | null>(() => {
    const vote = this.activeVote();
    return vote ? vote.user_vote : (this.comment().user_vote ?? null);
  });
  readonly score = computed(() => this.activeVote()?.score ?? this.comment().score);
  readonly failedAvatarUrl = signal<string | null>(null);
  readonly authorAvatarUrl = computed(() => {
    const url = resolveAvatarUrl(this.comment().author.profile_image);
    return url && url !== this.failedAvatarUrl() ? url : null;
  });
  readonly relativeTime = computed(() => this.formatTimeAgo(this.comment().post_time, this.now()));
  readonly isVoting = signal(false);

  upvote(): void {
    this.vote(true);
  }

  downvote(): void {
    this.vote(false);
  }

  private vote(up: boolean): void {
    if (this.isVoting()) return;

    const comment = this.comment();
    const request =
      this.currentUserVote() === up
        ? this.postService.removeVote(comment.ugc_id)
        : this.postService.setVote(comment.ugc_id, up);

    this.isVoting.set(true);
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (summary) => {
        if (this.comment().ugc_id === comment.ugc_id) {
          this.voteSummary.set(summary);
        }
        this.isVoting.set(false);
      },
      error: (error) => {
        this.isVoting.set(false);
        this.notificationService.showError(
          error.error?.detail ||
            error.error?.message ||
            this.translate.instant('posts.comments.voteFailed'),
        );
      },
    });
  }

  private formatTimeAgo(timestamp: string, now: number): string {
    const postedAt = Date.parse(timestamp);
    if (!Number.isFinite(postedAt)) return timestamp;

    const minutes = Math.floor(Math.max(0, now - postedAt) / 60_000);
    if (minutes < 1) return this.translate.instant('posts.time.justNow');
    if (minutes === 1) return this.translate.instant('posts.time.minuteAgo');
    if (minutes < 60) return this.translate.instant('posts.time.minutesAgo', { count: minutes });

    const hours = Math.floor(minutes / 60);
    if (hours === 1) return this.translate.instant('posts.time.hourAgo');
    if (hours < 24) return this.translate.instant('posts.time.hoursAgo', { count: hours });

    const days = Math.floor(hours / 24);
    if (days === 1) return this.translate.instant('posts.time.dayAgo');
    if (days < 30) return this.translate.instant('posts.time.daysAgo', { count: days });

    const months = Math.floor(days / 30);
    if (months === 1) return this.translate.instant('posts.time.monthAgo');
    if (months < 12) return this.translate.instant('posts.time.monthsAgo', { count: months });

    const years = Math.floor(days / 365);
    return years === 1
      ? this.translate.instant('posts.time.yearAgo')
      : this.translate.instant('posts.time.yearsAgo', { count: years });
  }
}
