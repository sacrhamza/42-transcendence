import { Component, EventEmitter, inject, Input, OnChanges, OnDestroy, OnInit, Output, signal, SimpleChanges } from '@angular/core';
import { FriendCard } from './friend-card/friend-card';
import { FriendRequestResponse, FriendsService, PeerResponse } from '../../services/friends-service';
import type { ConversationResponse } from '../../services/chat-service';
import { UserService } from '../../services/user-service';
import { NotificationService } from '../../services/notification';
import { Subscription } from 'rxjs';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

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
  private readonly translate = inject(TranslateService);
  readonly searchLoading = signal(false);
  readonly listLoading = signal(false);
  private initialized = false;
  private searchSubscription?: Subscription;
  private listSubscription?: Subscription;

  ngOnInit(): void {
    if (this.type === 'search') {
      this.searchUsers();
    } else if (!(this.view === 'messages' && this.conversations !== null)) {
      this.loadList();
    }
    this.initialized = true;
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (this.initialized && changes['searchQuery'] && this.type === 'search') {
      this.searchUsers();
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
    this.searchSubscription?.unsubscribe();
    this.listSubscription?.unsubscribe();
  }

  refreshList(): void {
    if (this.type === 'search') {
      this.searchUsers();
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

  private searchUsers(): void {
    const query = this.searchQuery.trim();
    this.searchSubscription?.unsubscribe();
    if (!query) {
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
