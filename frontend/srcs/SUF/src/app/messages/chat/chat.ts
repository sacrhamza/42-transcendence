import {
  Component,
  computed,
  effect,
  ElementRef,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { resolveAvatarUrl } from '../../core/utils/image-url';
import type { ChatMessageItem, ConversationResponse } from '../../services/chat-service';
import { ChatMessage } from './chat-message/chat-message';

@Component({
  imports: [ChatMessage, ReactiveFormsModule, TranslatePipe],
  selector: 'app-chat',
  styleUrl: './chat.scss',
  templateUrl: './chat.html',
})
export class Chat {
  readonly conversation = input<ConversationResponse | null>(null);
  readonly messages = input<ChatMessageItem[]>([]);
  readonly loading = input(false);
  readonly loadingMore = input(false);
  readonly hasMore = input(false);
  readonly loadError = input(false);
  readonly sending = input(false);
  readonly sendSuccessTick = input(0);
  readonly participantOnline = input<boolean | null>(null);
  readonly currentUserId = input<string | null>(null);

  readonly loadMore = output<void>();
  readonly sendMessage = output<string>();
  readonly retry = output<void>();

  readonly messageForm = new FormGroup({
    message: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(/\S/), Validators.maxLength(2000)],
    }),
  });

  private readonly messagesContainer = viewChild<ElementRef<HTMLDivElement>>('messagesContainer');
  readonly failedAvatarUrl = signal<string | null>(null);

  readonly participantAvatarUrl = computed(() => {
    const url = resolveAvatarUrl(this.conversation()?.participant.profileImage);
    return url && url !== this.failedAvatarUrl() ? url : null;
  });

  readonly participantInitial = computed(() => {
    const name = this.conversation()?.participant.username?.trim();
    return (name || '?').slice(0, 1).toUpperCase();
  });

  private lastConversationId: string | null = null;
  private lastMessageId: string | null = null;
  private firstMessageId: string | null = null;
  private lastSendSuccessTick = 0;
  private prevScrollHeight = 0;
  private pendingPrependAdjust = false;

  constructor() {
    effect(() => {
      const successTick = this.sendSuccessTick();
      if (successTick !== this.lastSendSuccessTick) {
        this.lastSendSuccessTick = successTick;
        this.messageForm.reset();
      }
    });

    effect(() => {
      const convId = this.conversation()?.conversationId ?? null;
      const list = this.messages();
      const firstId = list.length > 0 ? list[0].id : null;
      const lastId = list.length > 0 ? list[list.length - 1].id : null;

      const switchedConversation = convId !== this.lastConversationId;
      const prependedOlder =
        !switchedConversation &&
        this.pendingPrependAdjust &&
        firstId !== null &&
        firstId !== this.firstMessageId;
      const appendedNew =
        !switchedConversation && lastId !== null && lastId !== this.lastMessageId;

      this.lastConversationId = convId;
      this.firstMessageId = firstId;
      this.lastMessageId = lastId;

      if (switchedConversation) {
        this.failedAvatarUrl.set(null);
        this.messageForm.reset();
        this.pendingPrependAdjust = false;
        if (list.length > 0) {
          queueMicrotask(() => this.scrollToBottom());
        }
        return;
      }

      if (prependedOlder) {
        this.pendingPrependAdjust = false;
        const previousHeight = this.prevScrollHeight;
        queueMicrotask(() => {
          const el = this.messagesContainer()?.nativeElement;
          if (!el) return;
          el.scrollTop = el.scrollHeight - previousHeight;
        });
        return;
      }

      if (appendedNew) {
        queueMicrotask(() => this.scrollToBottom());
      }
    });
  }

  onScroll(): void {
    const el = this.messagesContainer()?.nativeElement;
    if (!el || this.loading() || this.loadingMore() || !this.hasMore()) return;

    if (el.scrollTop <= 40) {
      this.prevScrollHeight = el.scrollHeight;
      this.pendingPrependAdjust = true;
      this.loadMore.emit();
    }
  }

  onSubmit(): void {
    const active = this.conversation();
    if (!active || active.participant.deleted || this.sending() || this.messageForm.invalid) {
      return;
    }

    const content = this.messageForm.controls.message.value.trim();
    if (!content) return;

    this.sendMessage.emit(content);
  }

  private scrollToBottom(): void {
    const el = this.messagesContainer()?.nativeElement;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }
}
