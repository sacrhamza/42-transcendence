import { Component, signal } from '@angular/core';
import { FriendsList } from '../friends-list/friends-list';
import { TranslatePipe } from '@ngx-translate/core';

@Component({
  imports: [FriendsList, TranslatePipe],
  selector: 'app-friends-requests',
  styleUrl: './friends-requests.scss',
  templateUrl: './friends-requests.html',
})
export class FriendsRequests {
  readonly type = signal<'incoming' | 'outcoming'>('incoming');

  showIncoming(): void {
    this.type.set('incoming');
  }

  showOutgoing(): void {
    this.type.set('outcoming');
  }
}
