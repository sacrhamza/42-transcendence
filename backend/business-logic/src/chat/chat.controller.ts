import {
  Controller,
  Get,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { ChatService } from './chat.service.js';
import type { ConversationResponse } from '../common/types/conversation-response.type.js';
import { AuthenticationGuard } from '../guards/authentication.guard.js';
import type { AuthRequest } from '../common/types/auth-request.type.js';

@Controller('api/chat')
export class ChatController {
  constructor(private readonly chatservice: ChatService) {}

  @Get('conversations')
  @UseGuards(AuthenticationGuard)
  async getConversations(
    @Req() request: AuthRequest,
  ): Promise<ConversationResponse[]> {
    if (!request.user) throw new UnauthorizedException('Unauthorized');
    return this.chatservice.getConversations(BigInt(request.user.id));
  }
}
