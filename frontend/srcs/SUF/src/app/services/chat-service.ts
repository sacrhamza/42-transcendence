import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Service, signal } from '@angular/core';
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

interface SendMessageAck {
  success?: boolean;
  message?: SocketChatMessage;
}

@Service()
export class ChatService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(Auth);
  private readonly chatUrl = '/api/chat';

  private socket?: Socket;
  private signedOut = false;
  private retriedAuth = false;
  private refreshingPromise?: Promise<void>;

  readonly connected = signal(false);
  readonly incomingMessage$ = new Subject<SocketChatMessage>();
  readonly socketError$ = new Subject<string>();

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

  connect(): void {
    this.signedOut = false;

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
      });

      this.socket.on('disconnect', () => {
        this.connected.set(false);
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
          this.socketError$.next(error.message || 'Chat connection failed');
        }
      });

      this.socket.on('receiveMessage', (message: SocketChatMessage) => {
        this.incomingMessage$.next(message);
      });

      this.socket.on('exception', (payload: unknown) => {
        this.socketError$.next(this.extractSocketError(payload));
      });
    }

    if (!this.socket.connected) {
      this.socket.connect();
    }
  }

  disconnect(): void {
    this.signedOut = true;
    this.connected.set(false);
    this.socket?.disconnect();
  }

  sendMessage(receiverId: string, message: string): Promise<SocketChatMessage> {
    if (!this.socket?.connected) {
      return Promise.reject(new Error('Chat is not connected'));
    }

    return new Promise((resolve, reject) => {
      this.socket!
        .timeout(10_000)
        .emit('sendMessage', { receiverId, message }, (err: Error | null, ack?: SendMessageAck) => {
          if (err) {
            reject(err);
            return;
          }
          if (ack?.success && ack.message) {
            resolve(ack.message);
            return;
          }
          reject(new Error('Failed to send message'));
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
          this.socketError$.next('Session expired');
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
    return 'Chat error';
  }
}
