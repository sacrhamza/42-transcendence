import { Component } from '@angular/core';
import { ChatMessage } from './chat-message/chat-message';

@Component({
  imports: [ChatMessage],
  selector: 'app-chat',
  styleUrl: './chat.scss',
  templateUrl: './chat.html',
})
export class Chat {}
