import { DecimalPipe } from '@angular/common';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { catchError, distinctUntilChanged, map, Observable, of, switchMap } from 'rxjs';
import { Community, CommunityServices } from '../../services/community-services';
import { NotificationService } from '../../services/notification';
import { DiscussionPost, PostService } from '../../services/post-service';
import { PostList } from '../../post/post-list/post-list';

type CommunityProfileState =
  { status: 'loading' } | { status: 'loaded'; community: Community } | { status: 'error' };

const POST_PAGE_SIZE = 20;

@Component({
  imports: [DecimalPipe, ReactiveFormsModule, PostList],
  selector: 'app-community-profile-page',
  styleUrl: './community-profile.scss',
  templateUrl: './community-profile-page.html',
})
export class CommunityProfilePage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly communityService = inject(CommunityServices);
  private readonly postService = inject(PostService);
  private readonly notificationService = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);

  readonly state = signal<CommunityProfileState>({ status: 'loading' });
  private readonly seed = Math.random().toString(36).slice(2);
  readonly bannerVersion = signal('9.x');
  readonly bannerUrl = computed(() => {
    const current = this.state();
    if (current.status !== 'loaded') return '';
    return (
      `https://api.dicebear.com/${this.bannerVersion()}/shape-grid/svg` +
      `?seed=${current.community.id}-${this.seed}` +
      '&rowsVariant=rows02,rows03,rows04&rowsProbability=100' +
      '&shapeVariant=circle,square,hexagon,plus&shapeProbability=92'
    );
  });
  readonly logoFailed = signal(false);
  readonly postForm = new FormGroup({
    title: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(3), Validators.maxLength(300)],
    }),
    body: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(3), Validators.maxLength(10000)],
    }),
  });
  readonly posts = signal<DiscussionPost[]>([]);
  readonly postsLoading = signal(false);
  readonly postsLoadingMore = signal(false);
  readonly postsHasMore = signal(true);
  readonly postsLoadError = signal(false);
  readonly isCreatingPost = signal(false);
  private fetchedPostCount = 0;
  private readonly createdPostsNotFetched = new Set<number>();

  ngOnInit(): void {
    this.route.paramMap
      .pipe(
        map((params) => Number(params.get('id'))),
        distinctUntilChanged(),
        switchMap((id) => {
          this.state.set({ status: 'loading' });
          this.posts.set([]);
          this.postsLoading.set(false);
          this.postsLoadingMore.set(false);
          this.postsHasMore.set(true);
          this.postsLoadError.set(false);
          this.fetchedPostCount = 0;
          this.createdPostsNotFetched.clear();
          return this.fetchCommunity(id);
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((state) => {
        this.state.set(state);
        if (state.status === 'loaded') {
          this.loadPosts(state.community.id);
        }
      });
  }

  backToCommunities(): void {
    void this.router.navigate(['/community', 'discover']);
  }

  submitPost(): void {
    const current = this.state();
    if (current.status !== 'loaded' || this.isCreatingPost() || this.postsLoadingMore()) return;
    if (this.postForm.invalid) {
      this.postForm.markAllAsTouched();
      return;
    }

    const communityId = current.community.id;
    const { title, body } = this.postForm.getRawValue();
    this.isCreatingPost.set(true);
    this.postForm.disable();

    this.postService
      .createPost(communityId, { title: title.trim(), body: body.trim() })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (post) => {
          const latest = this.state();
          if (latest.status === 'loaded' && latest.community.id === communityId) {
            this.createdPostsNotFetched.add(post.id);
            this.posts.update((posts) => this.mergePosts([post], posts));
            this.state.update((state) =>
              state.status === 'loaded'
                ? {
                    status: 'loaded',
                    community: {
                      ...state.community,
                      post_count: state.community.post_count + 1,
                    },
                  }
                : state,
            );
          }

          this.postForm.reset();
          this.postForm.enable();
          this.isCreatingPost.set(false);
          this.notificationService.showSuccess('Post created successfully');
        },
        error: (error) => {
          this.postForm.enable();
          this.isCreatingPost.set(false);
          this.notificationService.showError(
            error.error?.detail || error.error?.message || 'Failed to create post',
          );
        },
      });
  }

  loadMorePosts(): void {
    const current = this.state();
    if (
      current.status !== 'loaded' ||
      !this.postsHasMore() ||
      this.postsLoading() ||
      this.postsLoadingMore() ||
      this.isCreatingPost()
    ) {
      return;
    }
    this.loadPosts(current.community.id, this.fetchedPostCount > 0);
  }

  private loadPosts(communityId: number, append = false): void {
    if (append) {
      this.postsLoadingMore.set(true);
    } else {
      this.postsLoading.set(true);
    }
    this.postsLoadError.set(false);
    const skip =
      this.fetchedPostCount === 0 ? 0 : this.fetchedPostCount + this.createdPostsNotFetched.size;

    this.postService
      .getPosts(communityId, '', skip, POST_PAGE_SIZE)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (page) => {
          const current = this.state();
          if (current.status !== 'loaded' || current.community.id !== communityId) return;
          const pageIds = new Set(page.map((post) => post.id));
          for (const postId of this.createdPostsNotFetched) {
            if (pageIds.has(postId)) this.createdPostsNotFetched.delete(postId);
          }
          this.fetchedPostCount += page.length;
          this.posts.update((posts) => this.mergePosts(posts, page));
          this.postsHasMore.set(page.length === POST_PAGE_SIZE);
          this.postsLoading.set(false);
          this.postsLoadingMore.set(false);
        },
        error: (error) => {
          const current = this.state();
          if (current.status !== 'loaded' || current.community.id !== communityId) return;
          this.postsLoading.set(false);
          this.postsLoadingMore.set(false);
          this.postsLoadError.set(true);
          this.notificationService.showError(
            error.error?.detail || error.error?.message || 'Failed to fetch posts',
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

  private fetchCommunity(id: number): Observable<CommunityProfileState> {
    if (!Number.isSafeInteger(id) || id <= 0) {
      this.notificationService.showError('Invalid community');
      return of<CommunityProfileState>({ status: 'error' });
    }

    return this.communityService.getCommunity(id).pipe(
      map((community): CommunityProfileState => ({ status: 'loaded', community })),
      catchError((error) => {
        this.notificationService.showError(error.error?.detail || 'Failed to fetch community');
        return of<CommunityProfileState>({ status: 'error' });
      }),
    );
  }
}
