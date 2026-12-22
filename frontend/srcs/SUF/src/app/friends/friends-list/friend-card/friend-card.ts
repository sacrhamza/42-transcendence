import { Component, EventEmitter, inject, input, Input, Output, signal } from '@angular/core';
import { FriendsService } from '../../../services/friends-service';
import { NotificationService } from '../../../services/notification';

@Component({
  imports: [],
  selector: 'app-friend-card',
  styleUrl: './friend-card.scss',
  templateUrl: './friend-card.html',
})
export class FriendCard {
  private readonly friendsService = inject(FriendsService);
  private readonly notificationService = inject(NotificationService);

  @Input() id = 0;
  @Input() username = 'Friend Name';
  @Input() date = 'DD/MM/YYYY';
  @Input() profileImage = '';
  @Input() isFriend = false;
  @Input() showMessageAction = false;
  @Input() showLastMessage = false;
  @Input() sentRequest = false;
  @Input() showAcceptActions = false;
  @Input() showDeclineActions = false;
  @Output() actionComplete = new EventEmitter<void>();


  addFriend(): void {
    this.friendsService.sendFriendRequest(this.id).subscribe({
      next: (response) => {
        this.notificationService.showSuccess(response.message);
      },
      error: (error) => {
        this.notificationService.showError(error.error?.message || 'Failed to send friend request');
      },
    });
  }

  removeFriend(): void {
    this.friendsService.removeFriend(this.id).subscribe({
      next: () => {
        this.notificationService.showSuccess('Friend removed');
        this.actionComplete.emit();
      },
      error: (error) => {
        this.notificationService.showError(error.error?.message || 'Failed to remove friend');
      },
    });
  }

  acceptRequest(): void {
    this.friendsService.acceptFriendRequest(this.id).subscribe({
      next: (response) => {
        this.notificationService.showSuccess(response.message);
        this.actionComplete.emit();
      },
      error: (error) => {
        this.notificationService.showError(error.error?.message || 'Failed to accept friend request');
      },
    });
  }

  declineRequest(): void {
    this.friendsService.declineFriendRequest(this.id).subscribe({
      next: () => {
        this.notificationService.showSuccess('Friend request declined');
        this.actionComplete.emit();
      },
      error: (error) => {
        this.notificationService.showError(error.error?.message || 'Failed to decline friend request');
      },
    });
  }
}
