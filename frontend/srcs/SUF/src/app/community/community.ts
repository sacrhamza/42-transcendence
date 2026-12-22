import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { Component, computed, inject, OnDestroy, OnInit, PLATFORM_ID, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { applySavedTheme } from '../design/theme-switcher/theme-switcher';
import { Community as CommunityModel, CommunityServices } from '../services/community-services';
import { NotificationService } from '../services/notification';
import { CommunityList } from './community-list/community-list';
import {
  CommunityDraft,
  CommunityModalState,
  CreateCommunityModal,
} from './create-community-modal/create-community-modal';

const PAGE_SIZE = 20;
type CommunityView = 'subscribed' | 'mine';

function appendUniqueCommunities(
  current: CommunityModel[],
  next: CommunityModel[],
): CommunityModel[] {
  const ids = new Set(current.map((community) => community.id));
  return [
    ...current,
    ...next.filter((community) => {
      if (ids.has(community.id)) return false;
      ids.add(community.id);
      return true;
    }),
  ];
}

function changeMemberCount(
  communities: CommunityModel[],
  communityId: number,
  change: number,
): CommunityModel[] {
  return communities.map((community) =>
    community.id === communityId
      ? { ...community, member_count: Math.max(0, community.member_count + change) }
      : community,
  );
}

@Component({
  imports: [RouterLink, ReactiveFormsModule, CommunityList, CreateCommunityModal],
  selector: 'app-community',
  styleUrl: './community.scss',
  templateUrl: './community.html',
})
export class Community implements OnInit, OnDestroy {
  private readonly router = inject(Router);
  private readonly communityService = inject(CommunityServices);
  private readonly notificationService = inject(NotificationService);
  private readonly route = inject(ActivatedRoute);
  private readonly params = toSignal(this.route.paramMap);
  private readonly document = inject(DOCUMENT);
  private readonly platformId = inject(PLATFORM_ID);

  readonly activeView = computed<CommunityView>(() =>
    this.params()?.get('view') === 'mine' ? 'mine' : 'subscribed',
  );
  readonly search = new FormControl('', { nonNullable: true });
  readonly searchOpen = signal(false);

  readonly onGetCommunities = signal<CommunityModel[]>([]);
  readonly onSearchCommunities = signal<CommunityModel[]>([]);
  readonly onPopularCommunities = signal<CommunityModel[]>([]);

  readonly communitiesLoading = signal(false);
  readonly searchLoading = signal(false);
  readonly popularCommunitiesLoading = signal(false);
  readonly hasMoreCommunities = signal(false);
  readonly hasMoreSearchResults = signal(false);
  readonly joinedIds = signal<number[]>([]);

  private communitiesPage = 0;
  private searchPage = 0;
  private searchSubscription?: Subscription;
  private viewSubscription?: Subscription;

  readonly modalState = signal<CommunityModalState>(null);
  readonly showCreatePopup = computed(() => this.modalState() === 'create');
  readonly editingCommunity = computed(() => {
    const modal = this.modalState();
    return modal && modal !== 'create' ? modal : null;
  });

  ngOnInit(): void {
    if (isPlatformBrowser(this.platformId)) {
      applySavedTheme(this.document);
    }
    this.viewSubscription = this.route.paramMap.subscribe(() => this.getCommunities());
    this.getPopularCommunities();
  }

  ngOnDestroy(): void {
    this.searchSubscription?.unsubscribe();
    this.viewSubscription?.unsubscribe();
  }

  readonly getCommunities = (loadMore = false): void => {
    if (this.communitiesLoading()) return;

    if (!loadMore) {
      this.communitiesPage = 0;
      this.onGetCommunities.set([]);
      this.hasMoreCommunities.set(false);
    }

    this.communitiesLoading.set(true);
    const skip = this.communitiesPage * PAGE_SIZE;
    const communitiesRequest =
      this.activeView() === 'mine'
        ? this.communityService.getCreatedCommunities(skip, PAGE_SIZE)
        : this.communityService.getSubscribedCommunities(skip, PAGE_SIZE);

    communitiesRequest.subscribe({
      next: (communities) => {
        this.onGetCommunities.update((current) =>
          loadMore
            ? appendUniqueCommunities(current, communities)
            : appendUniqueCommunities([], communities),
        );
        this.communitiesPage += 1;
        this.hasMoreCommunities.set(communities.length === PAGE_SIZE);
        this.communitiesLoading.set(false);
      },
      error: (error) => {
        this.communitiesLoading.set(false);
        this.notificationService.showError(
          error.error?.detail || 'Failed to fetch communities',
          error.error?.detail || 'Failed to fetch communities',
        );
      },
    });
  };

  readonly searchCommunities = (loadMore = false): void => {
    const query = this.search.value.trim();

    if (!loadMore) {
      this.searchSubscription?.unsubscribe();
      this.searchPage = 0;
      this.onSearchCommunities.set([]);
      this.hasMoreSearchResults.set(false);
      this.searchLoading.set(false);
    } else if (this.searchLoading() || !this.hasMoreSearchResults()) {
      return;
    }

    if (!query) return;

    this.searchLoading.set(true);
    this.searchSubscription = this.communityService
      .searchCommunities(query, this.searchPage, PAGE_SIZE)
      .subscribe({
        next: (communities) => {
          this.onSearchCommunities.update((current) =>
            loadMore
              ? appendUniqueCommunities(current, communities)
              : appendUniqueCommunities([], communities),
          );
          this.searchPage += 1;
          this.hasMoreSearchResults.set(communities.length === PAGE_SIZE);
          this.searchLoading.set(false);
        },
        error: (error) => {
          this.searchLoading.set(false);
          this.notificationService.showError(
            error.error?.detail || 'Failed to search communities',
            error.error?.detail || 'Failed to search communities',
          );
        },
      });
  };

  readonly getPopularCommunities = (): void => {
    this.popularCommunitiesLoading.set(true);
    this.communityService.getPopularCommunities(0, PAGE_SIZE).subscribe({
      next: (communities) => {
        this.onPopularCommunities.set(communities);
        this.popularCommunitiesLoading.set(false);
      },
      error: (error) => {
        this.popularCommunitiesLoading.set(false);
        this.notificationService.showError(
          error.error?.detail || 'Failed to fetch popular communities',
        );
      },
    });
  };

  readonly joinCommunity = (community: CommunityModel): void => {
    this.communityService.joinCommunity(community.id).subscribe({
      next: (response) => {
        this.joinedIds.update((ids) =>
          ids.includes(community.id) ? ids : [...ids, community.id],
        );
        this.onGetCommunities.update((items) => changeMemberCount(items, community.id, 1));
        this.onSearchCommunities.update((items) => changeMemberCount(items, community.id, 1));
        this.onPopularCommunities.update((items) => changeMemberCount(items, community.id, 1));
        this.notificationService.showSuccess(response.message);
      },
      error: (error) => {
        this.notificationService.showError(
          error.error?.detail || 'Failed to join community',
        );
      },
    });
  };

  readonly leaveCommunity = (community: CommunityModel): void => {
    this.communityService.leaveCommunity(community.id).subscribe({
      next: () => {
        this.joinedIds.update((ids) => ids.filter((id) => id !== community.id));
        this.onGetCommunities.update((items) => changeMemberCount(items, community.id, -1));
        this.onSearchCommunities.update((items) => changeMemberCount(items, community.id, -1));
        this.onPopularCommunities.update((items) => changeMemberCount(items, community.id, -1));
        this.notificationService.showSuccess('Left community');
      },
      error: (error) => {
        this.notificationService.showError(
          error.error?.detail || 'Failed to leave community',
        );
      },
    });
  };

  readonly openCommunity = (community: CommunityModel): void => {
    this.searchOpen.set(false);
    void this.router.navigate(['/community', community.id]);
  };

  readonly editCommunity = (community: CommunityModel): void => {
    this.modalState.set(community);
  };

  readonly createCommunity = (draft: CommunityDraft): void => {
    this.communityService
      .createCommunity({
        name: draft.name,
        description: draft.description,
        image: draft.image,
      })
      .subscribe({
        next: (community) => {
          this.onGetCommunities.update((current) => [
            community,
            ...current.filter((item) => item.id !== community.id),
          ]);
          this.joinedIds.update((ids) =>
            ids.includes(community.id) ? ids : [...ids, community.id],
          );
          this.modalState.set(null);
          void this.router.navigate(['/community', 'mine']);
        },
        error: (error) => {
          this.notificationService.showError(
            error.error?.detail || 'Failed to create community',
            error.error?.detail || 'Failed to create community',
          );
        },
      });
  };

  readonly updateCommunity = (draft: CommunityDraft): void => {
    const community = this.editingCommunity();
    if (!community) return;

    this.communityService
      .updateCommunity(community.id, {
        name: draft.name,
        description: draft.description,
        image: draft.image,
      })
      .subscribe({
        next: (updatedCommunity) => {
          this.onGetCommunities.update((communities) =>
            communities.map((item) =>
              item.id === updatedCommunity.id ? updatedCommunity : item,
            ),
          );
          this.onSearchCommunities.update((communities) =>
            communities.map((item) =>
              item.id === updatedCommunity.id ? updatedCommunity : item,
            ),
          );
          this.onPopularCommunities.update((communities) =>
            communities.map((item) =>
              item.id === updatedCommunity.id ? updatedCommunity : item,
            ),
          );
          this.modalState.set(null);
        },
        error: (error) => {
          this.notificationService.showError(
            error.error?.detail || 'Failed to update community',
            error.error?.detail || 'Failed to update community',
          );
        },
      });
  };
}
