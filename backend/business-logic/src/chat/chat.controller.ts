import { Controller, Get, Param } from '@nestjs/common';
import { ChatService } from './chat.service.js';

@Controller('api/chat')
export class ChatController {
  constructor(private readonly chatservice: ChatService) {}

  @Get('conversations/:user_id')
  async getConversations(@Param('user_id') user_id: string) {
    const conversations = await this.chatservice.getConversations(
      BigInt(user_id),
    );

    console.dir(conversations, { depth: null });

    return { message: 'Check server console' };
  }
}
