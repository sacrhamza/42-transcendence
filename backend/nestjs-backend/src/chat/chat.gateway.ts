import {
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
  WebSocketGateway,
  OnGatewayInit,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
  WsException,
} from '@nestjs/websockets';

import { Server, type Socket } from 'socket.io';
import { SendMessageDto } from '../dto/send-message.dto.js';
import { UsePipes, ValidationPipe } from '@nestjs/common';
import { parseCookie } from 'cookie';
import { JwtService } from '@nestjs/jwt';
import { SecretsService } from '../Secrets/secrets.service.js';
import { UseGuards } from '@nestjs/common';
import { WsAuthenticationGuard } from '../guards/ws-authentication.guard.js';
import { ChatService } from './chat.service.js';
import { OnEvent } from '@nestjs/event-emitter';
import { PresenceService } from './presence.service.js';

@WebSocketGateway({
  path: '/api/ws/',
  // cors: { origin: '*' },
})
@UseGuards(WsAuthenticationGuard)
@UsePipes(
  new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    exceptionFactory: (errors) => new WsException(errors),
  }),
)
export class ChatGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  constructor(
    private readonly jwtservice: JwtService,
    private readonly secretservice: SecretsService,
    private readonly chatservice: ChatService,
    private readonly presenceService: PresenceService,
  ) {}
  @WebSocketServer()
  server: Server;

  afterInit(server: Server) {
    // console.log('[WS] Gateway initialized');
    // server.engine.on('connection', (socket) => {
    //   console.log('[WS] Engine.IO connected:', socket.id);
    // });
    server.use(async (client, next) => {
      // console.log('Cookies:', client.handshake.headers.cookie);
      const cookies = parseCookie(client.handshake.headers.cookie ?? '');

      const token = cookies.access_token;
      // console.log('Access token exists:', !!token);
      if (!token) return next(new Error('Missing access token'));

      try {
        const pylode: {
          sub: string;
          session_id: string;
          exp: number;
        } = await this.jwtservice.verifyAsync(token, {
          secret: this.secretservice.jwt_access_secret,
        });
        client.data.user = {
          user_id: BigInt(pylode.sub),
          session_id: BigInt(pylode.session_id),
          exp: pylode.exp,
        };
      } catch {
        return next(new Error('Invalid or expired access token'));
      }

      next();
    });
  }

  async handleConnection(client: Socket): Promise<void> {
    const expiresIn = client.data.user.exp * 1000 - Date.now();
    if (expiresIn <= 0) {
      client.disconnect(true);
      return;
    }

    // // track duration of accesstoken
    const timer = setTimeout(() => {
      console.log('Token expired:', client.id);
      client.emit('auth_expired', {
        message: 'Access token expired',
      });
      client.disconnect(true);
    }, expiresIn);

    // if the client offline...
    client.once('disconnect', () => {
      clearTimeout(timer);
      console.log('Timer cleared:', client.id);
    });

    // check if this fisrt conection of user for nety her friends
    const userId = client.data.user.user_id;
    const wasOnline = this.presenceService.isUserOnline(this.server, userId);
    await client.join(`user:${client.data.user.user_id}`);
    await client.join(`session:${client.data.user.session_id}`);

    // send noty for all peers of this users !
    if (!wasOnline) {
      try {
        await this.presenceService.notifyPeers(this.server, userId);
      } catch (error) {
        console.error('Presence snapshot failed:', error);
      }
    }

    // Send current presence of all peers to the new socket
    try {
      const snapshot = await this.presenceService.getPresenceSnapshot(
        this.server,
        userId,
      );

      if (client.connected) {
        client.emit('presence.snapshot', snapshot);
      }
    } catch (error) {
      console.error('Presence snapshot failed:', error);
    }
  }

  async handleDisconnect(client: Socket): Promise<void> {
    const userId = client.data.user.user_id;

    const isOnline = this.presenceService.isUserOnline(this.server, userId);

    if (!isOnline) {
      try {
        await this.presenceService.notifyPeers(this.server, userId);
      } catch (error) {
        console.error('Presence notification failed:', error);
      }
    }
  }

  // listing to events that other service send to the chat getway !
  @OnEvent('session.revoked')
  handleSessionRevoked(payload: { session_id: bigint }): void {
    // console.log('Session revoked:', payload.session_id);
    const room = `session:${payload.session_id}`;
    // console.log('Session revoked:', payload.session_id);

    // console.log('Target sockets:', this.server.sockets.adapter.rooms.get(room));

    this.server.in(`session:${payload.session_id}`).disconnectSockets(true);
  }

  @OnEvent('user.deleted')
  handleUserDeleted(payload: { user_id: bigint }): void {
    const room = `user:${payload.user_id}`;

    this.server.in(room).disconnectSockets(true);
  }

  // event for send a message !
  @SubscribeMessage('sendMessage')
  async handleMessage(
    @MessageBody() data: SendMessageDto,
    @ConnectedSocket() client: Socket,
  ) {
    // console.log('HANDLE MESSAGE:', {
    //   sender_id: client.data.user.user_id,
    //   receiver_id: data.receiverId,
    //   expired: client.data.user.exp * 1000 <= Date.now(),
    // });
    // save message first then sned to reciver !

    const saved = await this.chatservice.sendMessage(
      client.data.user.user_id,
      BigInt(data.receiverId),
      data.message,
    );

    const message = {
      id: saved.id.toString(),
      conversationId: saved.fk_conversation_id.toString(),
      senderId: saved.fk_sender_id.toString(),
      content: saved.body,
      createdAt: saved.created_at.toISOString(),
    };

    this.server.to(`user:${data.receiverId}`).emit('receiveMessage', message);

    return {
      success: true,
      message: message,
    };
  }
}
