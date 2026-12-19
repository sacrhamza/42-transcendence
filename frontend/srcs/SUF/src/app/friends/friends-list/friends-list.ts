import { Component, inject, Input, OnChanges, OnDestroy, OnInit, signal, SimpleChanges } from '@angular/core';
import { FriendCard } from './friend-card/friend-card';
import { FriendRequestResponse, FriendsService, PeerResponse } from '../../services/friends-service';
import { UserService } from '../../services/user-service';
import { NotificationService } from '../../services/notification';
import { Subscription } from 'rxjs';

@Component({
  imports: [FriendCard],
  selector: 'app-friends-list',
  styleUrl: './friends-list.scss',
  templateUrl: './friends-list.html',
})
export class FriendsList implements OnInit, OnChanges, OnDestroy {
  @Input() view: 'friends' | 'messages' | 'incoming' | 'outcoming' = 'friends';
  @Input() searchQuery: string = '';
  @Input() type: 'search' | 'normal' = 'normal';
  readonly friends = signal<(PeerResponse | FriendRequestResponse)[]>([]);
  readonly userService = inject(UserService);
  readonly notificationService = inject(NotificationService);
  readonly friendsService = inject(FriendsService);
  readonly searchLoading = signal(false);
  private initialized = false;
  private searchSubscription?: Subscription;
  private listSubscription?: Subscription;

  ngOnInit(): void {
    if (this.type === 'search') {
      this.searchUsers();
    } else {
      this.loadList();
    }
    this.initialized = true;
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (this.initialized && changes['searchQuery'] && this.type === 'search') {
      this.searchUsers();
    }
    if (this.initialized && changes['view'] && this.type !== 'search') {
      this.loadList();
    }
  }

  ngOnDestroy(): void {
    this.searchSubscription?.unsubscribe();
    this.listSubscription?.unsubscribe();
  }

  refreshList(): void {
    this.loadList();
  }

  getUserId(friend: PeerResponse | FriendRequestResponse): number {
    return 'id' in friend ? friend.id : friend.user_id;
  }

  getIsPeer(friend: PeerResponse | FriendRequestResponse): boolean {
    return 'is_peer' in friend ? friend.is_peer ?? false : false;
  }

  getRequestDate(friend: PeerResponse | FriendRequestResponse): string {
    return 'sent_at' in friend ? friend.sent_at : '';
  }

  private loadList(): void {
    this.listSubscription?.unsubscribe();

    if (this.view === 'incoming') {
      this.listSubscription = this.friendsService.getIncomingRequests().subscribe({
        next: (result) => {
          this.friends.set(result);
        },
        error: (error) => {
          this.notificationService.showError(error.error?.message || 'Failed to fetch incoming friend requests');
        },
      });
      return;
    }

    if (this.view === 'outcoming') {
      this.listSubscription = this.friendsService.getOutgoingRequests().subscribe({
        next: (result) => {
          this.friends.set(result);
        },
        error: (error) => {
          this.notificationService.showError(error.error?.message || 'Failed to fetch outgoing friend requests');
        },
      });
      return;
    }

    this.listSubscription = this.friendsService.getFriends().subscribe({
      next: (result) => {
        this.friends.set(result);
      },
      error: (error) => {
        this.notificationService.showError(error.error?.message || 'Failed to fetch friends');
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
        this.notificationService.showError(error.error?.message || 'Failed to search users');
      }
    });
  }



}
