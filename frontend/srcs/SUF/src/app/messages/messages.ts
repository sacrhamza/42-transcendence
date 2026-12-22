import { Component, DestroyRef, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TranslateService } from '@ngx-translate/core';
import { Subscription } from 'rxjs';
import { FriendsList } from '../friends/friends-list/friends-list';
import {
  ChatMessageItem,
  ChatParticipant,
  ChatService,
  ConversationResponse,
  SocketChatMessage,
} from '../services/chat-service';
import { NotificationService } from '../services/notification';
import { UserService } from '../services/user-service';
import { Chat } from './chat/chat';

const MESSAGE_PAGE_SIZE = 20;
const DRAFT_CONVERSATION_PREFIX = 'draft-';

function isChatParticipant(value: unknown): value is ChatParticipant {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;
  return typeof candidate['id'] === 'string' && candidate['id'].length > 0;
}

function mergeUniqueMessages(
  current: ChatMessageItem[],
  incoming: ChatMessageItem[],
): ChatMessageItem[] {
  const byId = new Map<string, ChatMessageItem>();
  for (const msg of [...current, ...incoming]) {
    byId.set(msg.id, msg);
  }
  return [...byId.values()];
}

@Component({
  imports: [Chat, FriendsList],
  selector: 'app-messages',
  styleUrl: './messages.scss',
  templateUrl: './messages.html',
})
export class Messages implements OnInit, OnDestroy {
  private readonly chatService = inject(ChatService);
  private readonly userService = inject(UserService);
  private readonly notificationService = inject(NotificationService);
  private readonly translate = inject(TranslateService);
  private readonly destroyRef = inject(DestroyRef);

  readonly conversations = signal<ConversationResponse[]>([]);
  readonly conversationsLoading = signal(false);
  readonly selectedConversation = signal<ConversationResponse | null>(null);

  readonly messages = signal<ChatMessageItem[]>([]);
  readonly messagesLoading = signal(false);
  readonly loadingMore = signal(false);
  readonly hasMore = signal(false);
  readonly loadError = signal(false);
  readonly sending = signal(false);

  readonly currentUserId = () => this.userService.userData()?.id ?? null;

  private nextCursor: string | null = null;
  private pendingParticipant: ChatParticipant | null = null;
  private conversationsSubscription?: Subscription;
  private historySubscription?: Subscription;

  ngOnInit(): void {
    const stateParticipant = (history.state as Record<string, unknown> | null)?.[
      'startConversationWith'
    ];
    if (isChatParticipant(stateParticipant)) {
      this.pendingParticipant = stateParticipant;
    }

    this.loadConversations();
    this.chatService.connect();

    this.chatService.incomingMessage$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((message) => this.handleIncomingMessage(message));

    this.chatService.socketError$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((message) => this.notificationService.showError(message));
  }

  ngOnDestroy(): void {
    this.conversationsSubscription?.unsubscribe();
    this.historySubscription?.unsubscribe();
    this.chatService.disconnect();
  }

  selectConversation(conversation: ConversationResponse): void {
    if (this.selectedConversation()?.conversationId === conversation.conversationId) {
      return;
    }

    this.selectedConversation.set(conversation);
    this.messages.set([]);
    this.nextCursor = null;
    this.hasMore.set(false);
    this.loadError.set(false);

    if (this.isDraftConversation(conversation)) {
      return;
    }

    this.fetchHistory(conversation.conversationId, false);
  }

  loadOlderMessages(): void {
    const active = this.selectedConversation();
    if (
      !active ||
      this.isDraftConversation(active) ||
      !this.hasMore() ||
      !this.nextCursor ||
      this.messagesLoading() ||
      this.loadingMore()
    ) {
      return;
    }
    this.fetchHistory(active.conversationId, true);
  }

  retryHistory(): void {
    const active = this.selectedConversation();
    if (!active || this.isDraftConversation(active)) return;
    this.fetchHistory(active.conversationId, false);
  }

  async onSendMessage(content: string): Promise<void> {
    const active = this.selectedConversation();
    if (!active || this.sending()) return;

    this.sending.set(true);
    try {
      const saved = await this.chatService.sendMessage(active.participant.id, content);
      if (this.isDraftConversation(active)) {
        this.promoteDraftConversation(active, saved);
      }
      this.handleIncomingMessage(saved);
    } catch (error) {
      const message =
        error instanceof Error && error.message
          ? error.message
          : this.translate.instant('messages.sendFailed');
      this.notificationService.showError(message);
    } finally {
      this.sending.set(false);
    }
  }

  private loadConversations(): void {
    this.conversationsSubscription?.unsubscribe();
    this.conversationsLoading.set(true);

    this.conversationsSubscription = this.chatService.getConversations().subscribe({
      next: (list) => {
        this.conversations.set(list);
        this.conversationsLoading.set(false);
        this.openPendingConversation(list);
      },
      error: (error) => {
        this.conversationsLoading.set(false);
        this.openPendingConversation(this.conversations());
        this.notificationService.showError(
          error.error?.message || this.translate.instant('messages.loadConversationsFailed'),
        );
      },
    });
  }

  private fetchHistory(conversationId: string, appendOlder: boolean): void {
    this.historySubscription?.unsubscribe();

    if (appendOlder) {
      this.loadingMore.set(true);
    } else {
      this.messagesLoading.set(true);
    }
    this.loadError.set(false);

    const cursor = appendOlder ? (this.nextCursor ?? undefined) : undefined;
    this.historySubscription = this.chatService
      .getMessageHistory(conversationId, MESSAGE_PAGE_SIZE, cursor)
      .subscribe({
        next: (response) => {
          if (this.selectedConversation()?.conversationId !== conversationId) return;

          // Backend returns newest ID first; reverse for chronological top-to-bottom display.
          const orderedPage = [...response.messages].reverse();
          this.messages.update((current) =>
            appendOlder ? mergeUniqueMessages(orderedPage, current) : orderedPage,
          );
          this.nextCursor = response.nextCursor;
          this.hasMore.set(response.hasMore);
          this.messagesLoading.set(false);
          this.loadingMore.set(false);
        },
        error: (error) => {
          if (this.selectedConversation()?.conversationId !== conversationId) return;
          this.messagesLoading.set(false);
          this.loadingMore.set(false);
          this.loadError.set(true);
          this.notificationService.showError(
            error.error?.message || this.translate.instant('messages.loadMessagesFailed'),
          );
        },
      });
  }

  private handleIncomingMessage(message: SocketChatMessage): void {
    const item: ChatMessageItem = {
      id: message.id,
      senderId: message.senderId,
      content: message.content,
      createdAt: message.createdAt,
    };

    const active = this.selectedConversation();
    if (
      active &&
      this.isDraftConversation(active) &&
      message.senderId === active.participant.id
    ) {
      this.promoteDraftConversation(active, message);
    }

    if (this.selectedConversation()?.conversationId === message.conversationId) {
      this.messages.update((current) => mergeUniqueMessages(current, [item]));
    }

    const exists = this.conversations().some(
      (conv) => conv.conversationId === message.conversationId,
    );
    if (!exists) {
      this.loadConversations();
      return;
    }

    this.conversations.update((list) => {
      const target = list.find((conv) => conv.conversationId === message.conversationId);
      if (!target) return list;
      const updated: ConversationResponse = { ...target, lastMessage: item };
      return [updated, ...list.filter((conv) => conv.conversationId !== message.conversationId)];
    });
  }

  private isDraftConversation(conversation: ConversationResponse): boolean {
    return conversation.conversationId.startsWith(DRAFT_CONVERSATION_PREFIX);
  }

  private openPendingConversation(list: ConversationResponse[]): void {
    const pending = this.pendingParticipant;
    if (!pending) return;
    this.pendingParticipant = null;

    const existing = list.find((conv) => conv.participant.id === pending.id);
    if (existing) {
      this.selectConversation(existing);
      return;
    }

    this.selectConversation({
      conversationId: `${DRAFT_CONVERSATION_PREFIX}${pending.id}`,
      participant: pending,
      lastMessage: null,
    });
  }

  private promoteDraftConversation(
    draft: ConversationResponse,
    message: SocketChatMessage,
  ): void {
    const promoted: ConversationResponse = {
      conversationId: message.conversationId,
      participant: draft.participant,
      lastMessage: {
        id: message.id,
        senderId: message.senderId,
        content: message.content,
        createdAt: message.createdAt,
      },
    };
    this.selectedConversation.set(promoted);
    this.conversations.update((list) => [
      promoted,
      ...list.filter((conv) => conv.conversationId !== promoted.conversationId),
    ]);
  }
}
