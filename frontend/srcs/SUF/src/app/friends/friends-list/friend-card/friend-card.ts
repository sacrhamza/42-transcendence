import { Component, Input } from '@angular/core';

@Component({
  imports: [],
  selector: 'app-friend-card',
  styleUrl: './friend-card.scss',
  templateUrl: './friend-card.html',
})
export class FriendCard {
  @Input() isFriend = false;
  @Input() showMessageAction = false;
  @Input() showLastMessage = false;
}
