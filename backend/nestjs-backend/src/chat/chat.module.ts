import { Module } from '@nestjs/common';
import { ChatGateway } from './chat.gateway.js';
import { JwtModule } from '@nestjs/jwt';
import { SecretsModule } from '../Secrets/secrets.module.js';
import { WsAuthenticationGuard } from '../guards/ws-authentication.guard.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { ChatService } from './chat.service.js';
import { ChatController } from './chat.controller.js';
import { PresenceService } from './presence.service.js';

@Module({
  imports: [JwtModule, SecretsModule, PrismaModule],
  controllers: [ChatController],
  providers: [ChatGateway, WsAuthenticationGuard, ChatService, PresenceService],
})
export class ChatModule {}
