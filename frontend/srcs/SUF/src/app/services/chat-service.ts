import { HttpClient, HttpParams } from '@angular/common/http';
import { computed, inject, Service, signal } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { firstValueFrom, Observable, Subject } from 'rxjs';
import { io, Socket } from 'socket.io-client';
import { Auth } from './auth';

export interface ChatParticipant {
  id: string;
  username: string | null;
  profileImage: string;
  deleted: boolean;
}

export interface ChatMessageItem {
  id: string;
  senderId: string;
  content: string;
  createdAt: string;
}

export interface SocketChatMessage extends ChatMessageItem {
  conversationId: string;
}

export interface ConversationResponse {
  conversationId: string;
  participant: ChatParticipant;
  lastMessage: ChatMessageItem | null;
}

export interface MessageHistoryResponse {
  messages: ChatMessageItem[];
  hasMore: boolean;
  nextCursor: string | null;
}

export interface PresenceResponse {
  userId: string;
  online: boolean;
}

export class ChatAckTimeoutError extends Error {}

interface SendMessageAck {
  success?: boolean;
  message?: SocketChatMessage;
}

@Service()
export class ChatService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(Auth);
  private readonly translate = inject(TranslateService);
  private readonly chatUrl = '/api/chat';

  private socket?: Socket;
  private signedOut = false;
  private retriedAuth = false;
  private hasConnectedOnce = false;
  private activeConversationId: string | null = null;
  private refreshingPromise?: Promise<void>;
  private pendingSend?: { reject: (error: Error) => void };

  readonly connected = signal(false);
  readonly peerPresence = signal<Record<string, boolean>>({});
  readonly unreadConversationIds = signal<Record<string, boolean>>({});
  readonly unreadCount = computed(() => Object.keys(this.unreadConversationIds()).length);
  readonly incomingMessage$ = new Subject<SocketChatMessage>();
  readonly socketError$ = new Subject<string>();
  readonly reconnected$ = new Subject<void>();

  getConversations(): Observable<ConversationResponse[]> {
    return this.http.get<ConversationResponse[]>(`${this.chatUrl}/conversations`, {
      withCredentials: true,
    });
  }

  getMessageHistory(
    conversationId: string,
    limit = 20,
    cursor?: string,
  ): Observable<MessageHistoryResponse> {
    let params = new HttpParams().set('limit', limit);
    if (cursor) {
      params = params.set('cursor', cursor);
    }

    return this.http.get<MessageHistoryResponse>(
      `${this.chatUrl}/conversations/${encodeURIComponent(conversationId)}/messages`,
      { params, withCredentials: true },
    );
  }

  isUserOnline(userId: string | number | null | undefined): boolean | null {
    if (userId === null || userId === undefined) return null;
    const key = String(userId);
    const map = this.peerPresence();
    return Object.hasOwn(map, key) ? map[key] : null;
  }

  setActiveConversation(conversationId: string | null): void {
    this.activeConversationId = conversationId;
    if (conversationId) {
      this.markConversationRead(conversationId);
    }
  }

  markConversationRead(conversationId: string): void {
    if (!this.unreadConversationIds()[conversationId]) return;
    this.unreadConversationIds.update((current) => {
      const next = { ...current };
      delete next[conversationId];
      return next;
    });
  }

  isConversationUnread(conversationId: string): boolean {
    return Boolean(this.unreadConversationIds()[conversationId]);
  }

  connect(): void {
    this.signedOut = false;
    if (!this.socket?.connected) {
      this.retriedAuth = false;
    }

    if (!this.socket) {
      this.socket = io(window.location.origin, {
        path: '/api/ws/',
        withCredentials: true,
        transports: ['websocket'],
        autoConnect: false,
        reconnection: false,
      });

      this.socket.on('connect', () => {
        this.retriedAuth = false;
        this.connected.set(true);
        if (this.hasConnectedOnce) {
          this.reconnected$.next();
        } else {
          this.hasConnectedOnce = true;
        }
      });

      this.socket.on('disconnect', () => {
        this.connected.set(false);
        this.peerPresence.set({});
        if (this.pendingSend) {
          const pending = this.pendingSend;
          this.pendingSend = undefined;
          pending.reject(new Error(this.translate.instant('messages.notConnected')));
        }
      });

      this.socket.on('auth_expired', () => {
        void this.refreshAndReconnect();
      });

      this.socket.on('connect_error', (error: Error) => {
        this.connected.set(false);
        const isAuthError =
          error.message === 'Missing access token' ||
          error.message === 'Invalid or expired access token';

        if (isAuthError && !this.retriedAuth && !this.signedOut) {
          void this.refreshAndReconnect();
        } else {
          this.socketError$.next(error.message || this.translate.instant('messages.connectionFailed'));
        }
      });

      this.socket.on('presence.snapshot', (snapshot: PresenceResponse[]) => {
        if (!Array.isArray(snapshot)) return;
        const next: Record<string, boolean> = {};
        for (const peer of snapshot) {
          next[peer.userId] = peer.online;
        }
        this.peerPresence.set(next);
      });

      this.socket.on('presence.updated', (presence: PresenceResponse) => {
        if (!presence || typeof presence.userId !== 'string') return;
        this.peerPresence.update((current) => ({
          ...current,
          [presence.userId]: presence.online,
        }));
      });

      this.socket.on('receiveMessage', (message: SocketChatMessage) => {
        if (message.conversationId !== this.activeConversationId) {
          this.unreadConversationIds.update((current) => ({
            ...current,
            [message.conversationId]: true,
          }));
        }
        this.incomingMessage$.next(message);
      });

      this.socket.on('exception', (payload: unknown) => {
        const message = this.extractSocketError(payload);
        if (this.pendingSend) {
          const pending = this.pendingSend;
          this.pendingSend = undefined;
          pending.reject(new Error(message));
          return;
        }
        this.socketError$.next(message);
      });
    }

    if (!this.socket.connected) {
      this.socket.connect();
    }
  }

  disconnect(): void {
    this.signedOut = true;
    this.hasConnectedOnce = false;
    this.activeConversationId = null;
    this.connected.set(false);
    this.peerPresence.set({});
    this.unreadConversationIds.set({});
    if (this.pendingSend) {
      const pending = this.pendingSend;
      this.pendingSend = undefined;
      pending.reject(new Error(this.translate.instant('messages.notConnected')));
    }
    this.socket?.disconnect();
  }

  sendMessage(receiverId: string, message: string): Promise<SocketChatMessage> {
    if (!this.socket?.connected) {
      return Promise.reject(new Error(this.translate.instant('messages.notConnected')));
    }

    return new Promise((resolve, reject) => {
      let settled = false;
      const finishResolve = (saved: SocketChatMessage) => {
        if (settled) return;
        settled = true;
        this.pendingSend = undefined;
        resolve(saved);
      };
      const finishReject = (error: Error) => {
        if (settled) return;
        settled = true;
        this.pendingSend = undefined;
        reject(error);
      };

      this.pendingSend = { reject: finishReject };

      this.socket!
        .timeout(10_000)
        .emit('sendMessage', { receiverId, message }, (err: Error | null, ack?: SendMessageAck) => {
          if (err) {
            finishReject(new ChatAckTimeoutError(err.message || this.translate.instant('messages.sendTimedOut')));
            return;
          }
          if (ack?.success && ack.message) {
            finishResolve(ack.message);
            return;
          }
          finishReject(new Error(this.translate.instant('messages.sendFailed')));
        });
    });
  }

  private refreshAndReconnect(): Promise<void> {
    if (this.signedOut) return Promise.resolve();
    if (this.refreshingPromise) return this.refreshingPromise;

    this.retriedAuth = true;
    this.socket?.disconnect();

    this.refreshingPromise = firstValueFrom(this.auth.refreshToken())
      .then((refreshed) => {
        if (!refreshed) {
          this.socketError$.next(this.translate.instant('messages.sessionExpired'));
          return;
        }
        if (!this.signedOut) {
          this.socket?.connect();
        }
      })
      .finally(() => {
        this.refreshingPromise = undefined;
      });

    return this.refreshingPromise;
  }

  private extractSocketError(payload: unknown): string {
    if (typeof payload === 'string') return payload;
    if (payload && typeof payload === 'object' && 'message' in payload) {
      const msg = (payload as { message: unknown }).message;
      if (typeof msg === 'string') return msg;
      if (Array.isArray(msg) && msg.length > 0) {
        const first = msg[0];
        if (typeof first === 'string') return first;
        if (first && typeof first === 'object' && 'constraints' in first) {
          const constraints = (first as { constraints?: Record<string, string> }).constraints;
          const firstConstraint = constraints ? Object.values(constraints)[0] : undefined;
          if (firstConstraint) return firstConstraint;
        }
      }
    }
    return this.translate.instant('messages.chatError');
  }
}
