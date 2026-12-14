import { Component, Input } from '@angular/core';
import { FriendCard } from './friend-card/friend-card';

@Component({
  imports: [FriendCard],
  selector: 'app-friends-list',
  styleUrl: './friends-list.scss',
  templateUrl: './friends-list.html',
})
export class FriendsList {
  @Input() view: 'friends' | 'messages' = 'friends';
}
