import { Component, computed, DestroyRef, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Subscription } from 'rxjs';
import { resolveAvatarUrl } from '../core/utils/image-url';
import { FriendsList } from '../friends/friends-list/friends-list';
import {
  ChatAckTimeoutError,
  ChatMessageItem,
  ChatParticipant,
  ChatService,
  ConversationResponse,
  SocketChatMessage,
} from '../services/chat-service';
import { FriendsService, PeerResponse } from '../services/friends-service';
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

function compareMessageOrder(a: ChatMessageItem, b: ChatMessageItem): number {
  const timeCmp = a.createdAt.localeCompare(b.createdAt);
  if (timeCmp !== 0) return timeCmp;
  try {
    const idA = BigInt(a.id);
    const idB = BigInt(b.id);
    return idA < idB ? -1 : idA > idB ? 1 : 0;
  } catch {
    return a.id.localeCompare(b.id);
  }
}

function mergeUniqueMessages(
  current: ChatMessageItem[],
  incoming: ChatMessageItem[],
): ChatMessageItem[] {
  const byId = new Map<string, ChatMessageItem>();
  for (const msg of [...current, ...incoming]) {
    byId.set(msg.id, msg);
  }
  return [...byId.values()].sort(compareMessageOrder);
}

@Component({
  imports: [Chat, FriendsList, TranslatePipe],
  selector: 'app-messages',
  styleUrl: './messages.scss',
  templateUrl: './messages.html',
})
export class Messages implements OnInit, OnDestroy {
  readonly chatService = inject(ChatService);
  private readonly friendsService = inject(FriendsService);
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
  readonly sendSuccessTick = signal(0);

  readonly showFriendsPicker = signal(false);
  readonly friendsPickerLoading = signal(false);
  readonly pickerFriends = signal<PeerResponse[]>([]);

  readonly currentUserId = () => this.userService.userData()?.id ?? null;
  readonly activeParticipantOnline = computed<boolean | null>(() => {
    const participant = this.selectedConversation()?.participant;
    if (!participant || participant.deleted) return null;
    return this.chatService.isUserOnline(participant.id);
  });

  private nextCursor: string | null = null;
  private pendingParticipant: ChatParticipant | null = null;
  private conversationsSubscription?: Subscription;
  private historySubscription?: Subscription;
  private friendsSubscription?: Subscription;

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

    this.chatService.reconnected$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.reconcileAfterReconnect());

    this.chatService.socketError$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((message) => this.notificationService.showError(message));
  }

  ngOnDestroy(): void {
    this.conversationsSubscription?.unsubscribe();
    this.historySubscription?.unsubscribe();
    this.friendsSubscription?.unsubscribe();
    this.chatService.setActiveConversation(null);
  }

  toggleFriendsPicker(): void {
    const opening = !this.showFriendsPicker();
    this.showFriendsPicker.set(opening);
    if (!opening) return;

    this.friendsSubscription?.unsubscribe();
    this.friendsPickerLoading.set(true);
    this.friendsSubscription = this.friendsService.getFriends().subscribe({
      next: (friends) => {
        this.pickerFriends.set(friends);
        this.friendsPickerLoading.set(false);
      },
      error: (error) => {
        this.friendsPickerLoading.set(false);
        this.notificationService.showError(
          error.error?.detail || this.translate.instant('friends.notifications.fetchFriendsFailed'),
        );
      },
    });
  }

  startChatWithFriend(friend: PeerResponse): void {
    this.showFriendsPicker.set(false);
    this.pendingParticipant = {
      id: String(friend.id),
      username: friend.username,
      profileImage: friend.profile_image,
      deleted: false,
    };
    this.openPendingConversation(this.conversations());
  }

  resolveFriendAvatar(image: string): string | null {
    return resolveAvatarUrl(image);
  }

  selectConversation(conversation: ConversationResponse): void {
    if (this.selectedConversation()?.conversationId === conversation.conversationId) {
      this.chatService.markConversationRead(conversation.conversationId);
      return;
    }

    this.selectedConversation.set(conversation);
    this.chatService.setActiveConversation(
      this.isDraftConversation(conversation) ? null : conversation.conversationId,
    );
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
      this.sendSuccessTick.update((count) => count + 1);
      if (this.isDraftConversation(active)) {
        this.promoteDraftConversation(active, saved);
      }
      this.handleIncomingMessage(saved);
    } catch (error) {
      if (error instanceof ChatAckTimeoutError) {
        this.reconcileAfterTimeout(active);
      }
      const message =
        error instanceof Error && error.message
          ? error.message
          : this.translate.instant('messages.sendFailed');
      this.notificationService.showError(message);
    } finally {
      this.sending.set(false);
    }
  }

  private reconcileAfterReconnect(): void {
    this.loadConversations();
    const active = this.selectedConversation();
    if (active && !this.isDraftConversation(active)) {
      this.fetchHistory(active.conversationId, false, true);
    }
  }

  private reconcileAfterTimeout(active: ConversationResponse): void {
    if (this.isDraftConversation(active)) {
      this.pendingParticipant = active.participant;
      this.loadConversations();
      return;
    }
    this.loadConversations();
    this.fetchHistory(active.conversationId, false, true);
  }

  private loadConversations(): void {
    this.conversationsSubscription?.unsubscribe();
    this.conversationsLoading.set(true);

    this.conversationsSubscription = this.chatService.getConversations().subscribe({
      next: (list) => {
        this.conversations.set(list);
        this.conversationsLoading.set(false);
        this.openPendingConversation(list);
        const active = this.selectedConversation();
        if (active && !this.isDraftConversation(active)) {
          const refreshed = list.find((conv) => conv.conversationId === active.conversationId);
          if (refreshed) {
            this.selectedConversation.set(refreshed);
          }
        }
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

  private fetchHistory(
    conversationId: string,
    appendOlder: boolean,
    preserveExisting = false,
  ): void {
    this.historySubscription?.unsubscribe();

    if (appendOlder) {
      this.loadingMore.set(true);
    } else if (!preserveExisting) {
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
            appendOlder || preserveExisting
              ? mergeUniqueMessages(current, orderedPage)
              : orderedPage,
          );
          if (!preserveExisting) {
            this.nextCursor = response.nextCursor;
            this.hasMore.set(response.hasMore);
          }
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
    this.chatService.setActiveConversation(promoted.conversationId);
    this.conversations.update((list) => [
      promoted,
      ...list.filter((conv) => conv.conversationId !== promoted.conversationId),
    ]);
  }
}
