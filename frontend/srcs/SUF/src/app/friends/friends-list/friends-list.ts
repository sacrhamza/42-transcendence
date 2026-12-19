import { Component, inject, Input, OnInit, signal } from '@angular/core';
import { FriendCard } from './friend-card/friend-card';
import { FriendsService, PeerResponse } from '../../services/friends-service';
import { UserService } from '../../services/user-service';
import { NotificationService } from '../../services/notification';

@Component({
  imports: [FriendCard],
  selector: 'app-friends-list',
  styleUrl: './friends-list.scss',
  templateUrl: './friends-list.html',
})
export class FriendsList implements OnInit {
  @Input() view: 'friends' | 'messages' = 'friends';
  @Input() searchQuery: string = '';
  @Input() type: 'search' | 'normal' = 'normal';
  readonly friends = signal<PeerResponse[]>([]);
  readonly userService = inject(UserService);
  readonly notificationService = inject(NotificationService);
  readonly friendsService = inject(FriendsService);

  ngOnInit(): void {
    if (this.type === 'search') {
      if (this.searchQuery.trim() === '') {
        this.friends.set([]);
      } 
      else {
        this.userService.searchUsers(this.searchQuery).subscribe({
        next: (result) => {
          this.friends.set(result.map(user => ({
            id: parseInt(user.id, 10),
            username: user.username || '',
            profile_image: user.profileImage || '',
          })));
        },
        error: (error) => {
          this.notificationService.showError(error.error?.message || 'Failed to search users');
        }
      })
      }
    }
    else
    {
      this.friendsService.getFriends().subscribe({
        next: (result) => {
          this.friends.set(result);
        },
        error: (error) => {
          this.notificationService.showError(error.error?.message || 'Failed to fetch friends');
        }
      });
    }
  }
}
