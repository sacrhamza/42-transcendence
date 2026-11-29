import { Module } from '@nestjs/common';
import { ChatGateway } from './chat.gateway.js';
import { JwtModule } from '@nestjs/jwt';
import { SecretsModule } from '../Secrets/secrets.module.js';
import { WsAuthenticationGuard } from '../guards/ws-authentication.guard.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { ChatService } from './chat.service.js';

@Module({
  imports: [JwtModule, SecretsModule, PrismaModule],
  providers: [ChatGateway, WsAuthenticationGuard, ChatService],
})
export class ChatModule {}
