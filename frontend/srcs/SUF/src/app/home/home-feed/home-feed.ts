import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { debounceTime, distinctUntilChanged, Subscription } from 'rxjs';
import { PostList } from '../../post/post-list/post-list';
import { NotificationService } from '../../services/notification';
import { DiscussionPost, PostService } from '../../services/post-service';

const FEED_PAGE_SIZE = 20;

@Component({
  imports: [ReactiveFormsModule, RouterLink, PostList, TranslatePipe],
  selector: 'app-home-feed',
  templateUrl: './home-feed.html',
})
export class HomeFeed implements OnInit {
  private readonly postService = inject(PostService);
  private readonly notificationService = inject(NotificationService);
  private readonly translate = inject(TranslateService);
  private readonly destroyRef = inject(DestroyRef);

  readonly search = new FormControl('', { nonNullable: true });
  readonly posts = signal<DiscussionPost[]>([]);
  readonly loading = signal(false);
  readonly loadingMore = signal(false);
  readonly hasMore = signal(true);
  readonly loadError = signal(false);
  readonly activeQuery = signal('');

  private fetchedCount = 0;
  private feedSubscription?: Subscription;

  ngOnInit(): void {
    this.destroyRef.onDestroy(() => this.feedSubscription?.unsubscribe());

    this.search.valueChanges
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe((value) => {
        const nextQuery = value.trim();
        if (nextQuery === this.activeQuery()) return;
        this.activeQuery.set(nextQuery);
        this.loadFeed(false);
      });

    this.loadFeed(false);
  }

  refresh(): void {
    this.activeQuery.set(this.search.value.trim());
    this.loadFeed(false);
  }

  loadMore(): void {
    if (this.loading() || this.loadingMore()) return;
    if (!this.hasMore() && !this.loadError()) return;
    this.loadFeed(this.fetchedCount > 0);
  }

  private loadFeed(append: boolean): void {
    if (!append) {
      this.feedSubscription?.unsubscribe();
      this.fetchedCount = 0;
      this.posts.set([]);
      this.hasMore.set(true);
      this.loading.set(true);
      this.loadingMore.set(false);
    } else {
      this.loadingMore.set(true);
    }

    this.loadError.set(false);
    const query = this.activeQuery();
    const skip = append ? this.fetchedCount : 0;

    this.feedSubscription = this.postService
      .getLatestPosts(query, skip, FEED_PAGE_SIZE)
      .subscribe({
        next: (page) => {
          this.fetchedCount += page.length;
          this.posts.update((current) => this.mergePosts(append ? current : [], page));
          this.hasMore.set(page.length === FEED_PAGE_SIZE);
          this.loading.set(false);
          this.loadingMore.set(false);
        },
        error: (error) => {
          this.loading.set(false);
          this.loadingMore.set(false);
          this.loadError.set(true);
          this.notificationService.showError(
            error.error?.detail ||
              error.error?.message ||
              this.translate.instant('home.loadFailed'),
          );
        },
      });
  }

  private mergePosts(current: DiscussionPost[], incoming: DiscussionPost[]): DiscussionPost[] {
    const uniquePosts = new Map<number, DiscussionPost>();
    for (const post of [...current, ...incoming]) {
      uniquePosts.set(post.id, post);
    }
    return [...uniquePosts.values()];
  }
}
