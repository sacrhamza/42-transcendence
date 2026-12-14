import { Component, inject } from '@angular/core';
import { NotificationService } from '../../services/notification';

@Component({
  standalone: true,
  selector: 'app-notify-message',
  styleUrl: './notify-message.scss',
  templateUrl: './notify-message.html',
})
export class NotifyMessage {
  readonly notifications = inject(NotificationService);
}
