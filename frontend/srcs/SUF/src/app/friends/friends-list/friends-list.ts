import { Component, EventEmitter, inject, Input, OnChanges, OnDestroy, OnInit, Output, signal, SimpleChanges } from '@angular/core';
import { FriendCard } from './friend-card/friend-card';
import { FriendRequestResponse, FriendsService, PeerResponse } from '../../services/friends-service';
import { ChatService } from '../../services/chat-service';
import type { ConversationResponse } from '../../services/chat-service';
import { UserService } from '../../services/user-service';
import { NotificationService } from '../../services/notification';
import { debounceTime, distinctUntilChanged, Subject, Subscription } from 'rxjs';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

const SEARCH_USERNAME_PATTERN = /^[a-zA-Z][a-zA-Z0-9_-]{0,74}$/;

@Component({
  imports: [FriendCard, TranslatePipe],
  selector: 'app-friends-list',
  styleUrl: './friends-list.scss',
  templateUrl: './friends-list.html',
})
export class FriendsList implements OnInit, OnChanges, OnDestroy {
  @Input() view: 'friends' | 'messages' | 'incoming' | 'outcoming' = 'friends';
  @Input() searchQuery: string = '';
  @Input() type: 'search' | 'normal' = 'normal';
  @Input() conversations: ConversationResponse[] | null = null;
  @Input() selectedConversationId: string | null = null;
  @Input() conversationsLoading = false;
  @Output() selectConversation = new EventEmitter<ConversationResponse>();
  readonly friends = signal<(PeerResponse | FriendRequestResponse)[]>([]);
  readonly userService = inject(UserService);
  readonly notificationService = inject(NotificationService);
  readonly friendsService = inject(FriendsService);
  readonly chatService = inject(ChatService);
  private readonly translate = inject(TranslateService);
  readonly searchLoading = signal(false);
  readonly listLoading = signal(false);
  private initialized = false;
  private readonly searchInput$ = new Subject<string>();
  private searchInputSubscription?: Subscription;
  private searchSubscription?: Subscription;
  private listSubscription?: Subscription;

  ngOnInit(): void {
    if (this.type === 'search') {
      this.searchInputSubscription = this.searchInput$
        .pipe(debounceTime(300), distinctUntilChanged())
        .subscribe((query) => this.executeUserSearch(query));
      this.queueSearch();
    } else if (!(this.view === 'messages' && this.conversations !== null)) {
      this.loadList();
    }
    this.initialized = true;
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (this.initialized && changes['searchQuery'] && this.type === 'search') {
      this.queueSearch();
    }
    if (
      this.initialized &&
      changes['view'] &&
      this.type !== 'search' &&
      !(this.view === 'messages' && this.conversations !== null)
    ) {
      this.loadList();
    }
  }

  ngOnDestroy(): void {
    this.searchInputSubscription?.unsubscribe();
    this.searchSubscription?.unsubscribe();
    this.listSubscription?.unsubscribe();
  }

  refreshList(): void {
    if (this.type === 'search') {
      this.executeUserSearch(this.searchQuery.trim());
      return;
    }
    this.loadList();
  }

  getUserId(friend: PeerResponse | FriendRequestResponse): number {
    return 'user_id' in friend ? friend.user_id : friend.id;
  }

  getIsPeer(friend: PeerResponse | FriendRequestResponse): boolean {
    if ('is_peer' in friend)
      return friend.is_peer ?? false;
    else if ((this.type !== 'search' && this.view === 'friends'))
      return true;
    return false;
  }

  getRequestDate(friend: PeerResponse | FriendRequestResponse): string {
    return 'sent_at' in friend ? friend.sent_at : '';
  }

  toNumericId(id: string): number {
    return Number.parseInt(id, 10) || 0;
  }

  private loadList(): void {
    this.listSubscription?.unsubscribe();
    this.listLoading.set(true);

    if (this.view === 'incoming') {
      this.listSubscription = this.friendsService.getIncomingRequests().subscribe({
        next: (result) => {
          this.friends.set(result);
          this.listLoading.set(false);
        },
        error: (error) => {
          this.listLoading.set(false);
          this.notificationService.showError(error.error?.detail || this.translate.instant('friends.notifications.fetchIncomingFailed'));
        },
      });
      return;
    }

    if (this.view === 'outcoming') {
      this.listSubscription = this.friendsService.getOutgoingRequests().subscribe({
        next: (result) => {
          this.friends.set(result);
          this.listLoading.set(false);
        },
        error: (error) => {
          this.listLoading.set(false);
          this.notificationService.showError(error.error?.detail || this.translate.instant('friends.notifications.fetchOutgoingFailed'));
        },
      });
      return;
    }

    this.listSubscription = this.friendsService.getFriends().subscribe({
      next: (result) => {
        this.friends.set(result);
        this.listLoading.set(false);
      },
      error: (error) => {
        this.listLoading.set(false);
        this.notificationService.showError(error.error?.detail || this.translate.instant('friends.notifications.fetchFriendsFailed'));
      },
    });
  }

  private queueSearch(): void {
    const query = this.searchQuery.trim();
    this.searchSubscription?.unsubscribe();
    if (!query || !SEARCH_USERNAME_PATTERN.test(query)) {
      this.friends.set([]);
      this.searchLoading.set(false);
      this.searchInput$.next('');
      return;
    }

    this.searchLoading.set(true);
    this.searchInput$.next(query);
  }

  private executeUserSearch(query: string): void {
    this.searchSubscription?.unsubscribe();
    if (!query || !SEARCH_USERNAME_PATTERN.test(query)) {
      this.friends.set([]);
      this.searchLoading.set(false);
      return;
    }

    this.searchLoading.set(true);
    this.searchSubscription = this.userService.searchUsers(query).subscribe({
      next: (result) => {
        this.friends.set(result.map(user => ({
          id: parseInt(user.id, 10),
          username: user.username,
          profile_image: user.profileImage,
          is_peer: user.peer,
        })));
        this.searchLoading.set(false);
      },
      error: (error) => {
        this.friends.set([]);
        this.searchLoading.set(false);
        this.notificationService.showError(error.error?.message || this.translate.instant('friends.notifications.searchFailed'));
      }
    });
  }



}
