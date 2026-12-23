import { Component, DestroyRef, OnInit, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { NotificationService } from '../../../../services/notification';
import { PostService } from '../../../../services/post-service';
import type { PostComment } from '../../../../services/post-service';
import { PostCommentCard } from '../post-comment-card/post-comment-card';
import { interval } from 'rxjs';

const COMMENT_PAGE_SIZE = 20;

@Component({
  imports: [PostCommentCard, ReactiveFormsModule, TranslatePipe],
  selector: 'app-post-comment-list',
  templateUrl: './post-comment-list.html',
})
export class PostCommentList implements OnInit {
  private readonly postService = inject(PostService);
  private readonly notificationService = inject(NotificationService);
  private readonly translate = inject(TranslateService);
  private readonly destroyRef = inject(DestroyRef);
  private nextSkip = 0;

  readonly postId = input.required<number>();
  readonly commentsCountChange = output<number>();
  readonly commentCreated = output<void>();
  readonly commentsLoading = signal(true);
  readonly loadingMore = signal(false);
  readonly commentsError = signal(false);
  readonly hasMore = signal(true);
  readonly isCreatingComment = signal(false);
  readonly comments = signal<PostComment[]>([]);
  readonly currentTime = signal(Date.now());
  readonly commentForm = new FormGroup({
    body: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(/\S/), Validators.maxLength(5000)],
    }),
  });

  ngOnInit(): void {
    this.loadPage();
    interval(60_000)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.currentTime.set(Date.now()));
  }

  loadMore(): void {
    if (!this.hasMore() || this.loadingMore() || this.commentsLoading()) return;
    this.loadPage();
  }

  submitComment(): void {
    if (this.commentForm.invalid) {
      this.commentForm.markAllAsTouched();
      return;
    }
    if (this.isCreatingComment()) return;

    const body = this.commentForm.controls.body.value.trim();
    this.isCreatingComment.set(true);

    this.postService
      .createComment(this.postId(), body)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (comment) => {
          this.comments.update((comments) => this.mergeComments(comments, [comment]));
          this.commentForm.reset();
          this.isCreatingComment.set(false);
          this.commentCreated.emit();
          this.notificationService.showSuccess(this.translate.instant('posts.comments.added'));
        },
        error: (error) => {
          this.isCreatingComment.set(false);
          this.notificationService.showError(
            error.error?.detail ||
              error.error?.message ||
              this.translate.instant('posts.comments.addFailed'),
          );
        },
      });
  }

  private loadPage(): void {
    const isInitialPage = this.nextSkip === 0;
    if (isInitialPage) {
      this.commentsLoading.set(true);
    } else {
      this.loadingMore.set(true);
    }
    this.commentsError.set(false);

    this.postService
      .getComments(this.postId(), this.nextSkip, COMMENT_PAGE_SIZE)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (page) => {
          this.comments.update((comments) => this.mergeComments(comments, page));
          this.nextSkip += page.length;
          this.hasMore.set(page.length === COMMENT_PAGE_SIZE);
          this.commentsLoading.set(false);
          this.loadingMore.set(false);
          this.commentsCountChange.emit(this.comments().length);
        },
        error: (error) => {
          this.commentsLoading.set(false);
          this.loadingMore.set(false);
          this.commentsError.set(true);
          this.notificationService.showError(
            error.error?.detail ||
              error.error?.message ||
              this.translate.instant('posts.comments.fetchFailed'),
          );
        },
      });
  }

  private mergeComments(current: PostComment[], incoming: PostComment[]): PostComment[] {
    const uniqueComments = new Map<number, PostComment>();
    for (const comment of [...current, ...incoming]) {
      uniqueComments.set(comment.id, comment);
    }
    return [...uniqueComments.values()].sort(
      (a, b) => a.post_time.localeCompare(b.post_time) || a.id - b.id,
    );
  }
}
