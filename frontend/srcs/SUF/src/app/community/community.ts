import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { Component, computed, inject, OnDestroy, OnInit, PLATFORM_ID, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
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

function updateCommunityMembership(
  communities: CommunityModel[],
  communityId: number,
  isMember: boolean,
): CommunityModel[] {
  const change = isMember ? 1 : -1;
  return communities.map((community) =>
    community.id === communityId
      ? {
          ...community,
          is_member: isMember,
          member_count:
            community.is_member === isMember
              ? community.member_count
              : Math.max(0, community.member_count + change),
        }
      : community,
  );
}

@Component({
  imports: [RouterLink, ReactiveFormsModule, CommunityList, CreateCommunityModal, TranslatePipe],
  selector: 'app-community',
  styleUrl: './community.scss',
  templateUrl: './community.html',
})
export class Community implements OnInit, OnDestroy {
  private readonly router = inject(Router);
  private readonly communityService = inject(CommunityServices);
  private readonly notificationService = inject(NotificationService);
  private readonly translate = inject(TranslateService);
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
  private communitiesSubscription?: Subscription;
  private popularSubscription?: Subscription;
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
    this.communitiesSubscription?.unsubscribe();
    this.popularSubscription?.unsubscribe();
    this.searchSubscription?.unsubscribe();
    this.viewSubscription?.unsubscribe();
  }

  readonly getCommunities = (loadMore = false): void => {
    if (!loadMore) {
      this.communitiesSubscription?.unsubscribe();
      this.communitiesPage = 0;
      this.onGetCommunities.set([]);
      this.hasMoreCommunities.set(false);
    } else if (this.communitiesLoading() || !this.hasMoreCommunities()) {
      return;
    }

    this.communitiesLoading.set(true);
    const skip = this.communitiesPage * PAGE_SIZE;
    const communitiesRequest =
      this.activeView() === 'mine'
        ? this.communityService.getCreatedCommunities(skip, PAGE_SIZE)
        : this.communityService.getSubscribedCommunities(skip, PAGE_SIZE);

    this.communitiesSubscription = communitiesRequest.subscribe({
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
          error.error?.detail || this.translate.instant('community.notifications.fetchFailed'),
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
    const skip = this.searchPage * PAGE_SIZE;
    this.searchSubscription = this.communityService
      .searchCommunities(query, skip, PAGE_SIZE)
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
            error.error?.detail || this.translate.instant('community.notifications.searchFailed'),
          );
        },
      });
  };

  readonly getPopularCommunities = (): void => {
    this.popularSubscription?.unsubscribe();
    this.popularCommunitiesLoading.set(true);
    this.popularSubscription = this.communityService.getPopularCommunities(0, PAGE_SIZE).subscribe({
      next: (communities) => {
        this.onPopularCommunities.set(communities);
        this.popularCommunitiesLoading.set(false);
      },
      error: (error) => {
        this.popularCommunitiesLoading.set(false);
        this.notificationService.showError(
          error.error?.detail || this.translate.instant('community.notifications.popularFailed'),
        );
      },
    });
  };

  readonly joinCommunity = (community: CommunityModel): void => {
    this.communityService.joinCommunity(community.id).subscribe({
      next: (response) => {
        const joinedCommunity: CommunityModel = {
          ...community,
          is_member: true,
          member_count: community.is_member ? community.member_count : community.member_count + 1,
        };
        this.joinedIds.update((ids) =>
          ids.includes(community.id) ? ids : [...ids, community.id],
        );
        this.onGetCommunities.update((items) => {
          if (items.some((item) => item.id === community.id)) {
            return updateCommunityMembership(items, community.id, true);
          }
          return this.activeView() === 'subscribed' ? [joinedCommunity, ...items] : items;
        });
        this.onSearchCommunities.update((items) =>
          updateCommunityMembership(items, community.id, true),
        );
        this.onPopularCommunities.update((items) =>
          items.filter((item) => item.id !== community.id),
        );
        this.getPopularCommunities();
        this.notificationService.showSuccess(response.message);
      },
      error: (error) => {
        this.notificationService.showError(
          error.error?.detail || this.translate.instant('community.notifications.joinFailed'),
        );
      },
    });
  };

  readonly leaveCommunity = (community: CommunityModel): void => {
    this.communityService.leaveCommunity(community.id).subscribe({
      next: () => {
        this.joinedIds.update((ids) => ids.filter((id) => id !== community.id));
        this.onGetCommunities.update((items) =>
          updateCommunityMembership(items, community.id, false),
        );
        this.onSearchCommunities.update((items) =>
          updateCommunityMembership(items, community.id, false),
        );
        this.getPopularCommunities();
        this.notificationService.showSuccess(
          this.translate.instant('community.notifications.left'),
        );
      },
      error: (error) => {
        this.notificationService.showError(
          error.error?.detail || this.translate.instant('community.notifications.leaveFailed'),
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
        ...(draft.image ? { image: draft.image } : {}),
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
            error.error?.detail || this.translate.instant('community.notifications.createFailed'),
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
        ...(draft.image ? { image: draft.image } : {}),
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
            error.error?.detail || this.translate.instant('community.notifications.updateFailed'),
          );
        },
      });
  };
}
