import {Service, signal } from '@angular/core';

export type NotificationType = 'success' | 'error';

export interface NotificationMessage {
  type: NotificationType;
  message: string;
}

@Service()
export class NotificationService {
  readonly notification = signal<NotificationMessage | null>(null);

  private timeoutId: ReturnType<typeof setTimeout> | undefined;

  showSuccess(message: string, durationMs = 4000): void {
    this.show(message, 'success', durationMs);
  }

  showError(message: string, durationMs = 4000): void {
    this.show(message, 'error', durationMs);
  }

  dismiss(): void {
    if (this.timeoutId !== undefined) {
      clearTimeout(this.timeoutId);
      this.timeoutId = undefined;
    }

    this.notification.set(null);
  }

  private show(message: string, type: NotificationType, durationMs: number): void {
    if (this.timeoutId !== undefined) {
      clearTimeout(this.timeoutId);
    }

    this.notification.set({ message, type });
    this.timeoutId = setTimeout(() => this.dismiss(), Math.max(0, durationMs));
  }
}
