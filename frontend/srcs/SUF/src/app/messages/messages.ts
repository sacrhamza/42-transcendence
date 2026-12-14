import { Component } from '@angular/core';
import { Chat } from './chat/chat';
import { FriendsList } from '../friends/friends-list/friends-list';


@Component({
  imports: [Chat, FriendsList],
  selector: 'app-messages',
  styleUrl: './messages.scss',
  templateUrl: './messages.html',
})
export class Messages {}
