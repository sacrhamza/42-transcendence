import { Component } from '@angular/core';
import { FriendsList } from './friends-list/friends-list';

@Component({
  imports: [FriendsList],
  selector: 'app-friends',
  styleUrl: './friends.scss',
  templateUrl: './friends.html',
})
export class Friends {}
