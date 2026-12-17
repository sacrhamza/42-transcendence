import { DatePipe } from '@angular/common';
import { Component, Input } from '@angular/core';

@Component({
  imports: [DatePipe],
  selector: 'app-chat-message',
  styleUrl: './chat-message.scss',
  templateUrl: './chat-message.html',
})
export class ChatMessage {
  @Input() message = '';
  @Input() isSender = false;
  @Input() sentAt: Date | string | number | null = null;
}
