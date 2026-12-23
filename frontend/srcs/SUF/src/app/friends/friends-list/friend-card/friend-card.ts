import { Component, EventEmitter, inject, Input, Output, signal } from '@angular/core';
import { Router } from '@angular/router';
import { FriendsService } from '../../../services/friends-service';
import { NotificationService } from '../../../services/notification';
import { resolveAvatarUrl } from '../../../core/utils/image-url';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { UserProfileModal } from '../../../profile/user-profile-modal/user-profile-modal';

@Component({
  imports: [TranslatePipe, UserProfileModal],
  selector: 'app-friend-card',
  styleUrl: './friend-card.scss',
  templateUrl: './friend-card.html',
})
export class FriendCard {
  private readonly friendsService = inject(FriendsService);
  private readonly notificationService = inject(NotificationService);
  private readonly translate = inject(TranslateService);
  private readonly router = inject(Router);

  @Input() id = 0;
  @Input() username = 'Friend Name';
  @Input() date = 'DD/MM/YYYY';
  @Input() profileImage = '';
  @Input() isFriend = false;
  @Input() isOnline: boolean | null = null;
  @Input() hasUnread = false;
  @Input() showMessageAction = false;
  @Input() showLastMessage = false;
  @Input() lastMessage = '';
  @Input() selected = false;
  @Input() showActions = true;
  @Input() sentRequest = false;
  @Input() showAcceptActions = false;
  @Input() showDeclineActions = false;
  @Output() actionComplete = new EventEmitter<void>();
  @Output() cardClick = new EventEmitter<void>();

  readonly failedImageUrl = signal<string | null>(null);
  readonly requestSent = signal(false);
  readonly profileModalOpen = signal(false);

  get resolvedProfileImage(): string | null {
    const url = resolveAvatarUrl(this.profileImage);
    return url && url !== this.failedImageUrl() ? url : null;
  }

  get avatarInitial(): string {
    return (this.username?.trim() || '?').slice(0, 1).toUpperCase();
  }

  openProfileModal(): void {
    if (!this.id) return;
    this.profileModalOpen.set(true);
  }

  openMessage(): void {
    if (!this.id) return;
    void this.router.navigate(['/messages'], {
      state: {
        startConversationWith: {
          id: String(this.id),
          username: this.username,
          profileImage: this.profileImage,
          deleted: false,
        },
      },
    });
  }

  addFriend(): void {
    if (this.requestSent()) return;
    this.friendsService.sendFriendRequest(this.id).subscribe({
      next: (response) => {
        this.requestSent.set(true);
        this.notificationService.showSuccess(response.message);
        this.actionComplete.emit();
      },
      error: (error) => {
        this.notificationService.showError(error.error?.detail || this.translate.instant('friends.notifications.sendFailed'));
      },
    });
  }

  removeFriend(): void {
    this.friendsService.removeFriend(this.id).subscribe({
      next: () => {
        this.notificationService.showSuccess(this.translate.instant('friends.notifications.friendRemoved'));
        this.actionComplete.emit();
      },
      error: (error) => {
        this.notificationService.showError(error.error?.detail || this.translate.instant('friends.notifications.removeFailed'));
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
        this.notificationService.showError(error.error?.detail || this.translate.instant('friends.notifications.acceptFailed'));
      },
    });
  }

  declineRequest(): void {
    this.friendsService.declineFriendRequest(this.id).subscribe({
      next: () => {
        this.notificationService.showSuccess(this.translate.instant('friends.notifications.declined'));
        this.actionComplete.emit();
      },
      error: (error) => {
        this.notificationService.showError(error.error?.detail || this.translate.instant('friends.notifications.declineFailed'));
      },
    });
  }
}
