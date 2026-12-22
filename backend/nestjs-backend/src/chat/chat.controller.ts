import {
  BadRequestException,
  Controller,
  Get,
  Param,
  Query,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { ChatService } from './chat.service.js';
import type { ConversationResponse } from '../common/types/conversation-response.type.js';
import type { MessageHistoryResponse } from '../common/types/message-history-response.type.js';
import { AuthenticationGuard } from '../guards/authentication.guard.js';
import type { AuthRequest } from '../common/types/auth-request.type.js';
import { I18nService, I18nContext } from 'nestjs-i18n';

@Controller('api/chat')
export class ChatController {
  constructor(
    private readonly chatservice: ChatService,
    private readonly i18n: I18nService,
  ) {}

  @Get('conversations')
  @UseGuards(AuthenticationGuard)
  async getConversations(
    @Req() request: AuthRequest,
  ): Promise<ConversationResponse[]> {
    if (!request.user)
      throw new UnauthorizedException(
        this.i18n.t('auth.UNAUTHORIZED', {
          lang: I18nContext.current()?.lang ?? 'en',
        }),
      );
    return this.chatservice.getConversations(BigInt(request.user.id));
  }
  // history
  @Get('conversations/:conversation_id/messages')
  @UseGuards(AuthenticationGuard)
  async get_Message_Hestory(
    @Req() request: AuthRequest,
    @Param('conversation_id') conversation_id: string,
    @Query('limit') limit?: string,
    @Query('cursor') cursor?: string,
  ): Promise<MessageHistoryResponse> {
    if (!request.user)
      throw new UnauthorizedException(
        this.i18n.t('auth.UNAUTHORIZED', {
          lang: I18nContext.current()?.lang ?? 'en',
        }),
      );
    if (!/^[1-9][0-9]{0,18}$/.test(conversation_id))
      throw new BadRequestException(
        this.i18n.t('chat.INVALID_CONVERSATION_ID', {
          lang: I18nContext.current()?.lang ?? 'en',
        }),
      );

    const conversationId = BigInt(conversation_id);
    const userId = BigInt(request.user.id);

    if (conversationId > 9223372036854775807n)
      throw new BadRequestException(
        this.i18n.t('chat.INVALID_CONVERSATION_ID', {
          lang: I18nContext.current()?.lang ?? 'en',
        }),
      );

    // validet this limite option ...
    let messageLimit = 20;

    if (limit !== undefined) {
      if (typeof limit !== 'string' || !/^[1-9][0-9]?$/.test(limit)) {
        throw new BadRequestException(
          this.i18n.t('chat.INVALID_LIMIT', {
            lang: I18nContext.current()?.lang ?? 'en',
          }),
        );
      }
      messageLimit = Number(limit);
    }

    // validet this courcer ...
    let messageCursor: bigint | undefined;

    if (cursor !== undefined) {
      if (typeof cursor !== 'string' || !/^[1-9][0-9]{0,18}$/.test(cursor)) {
        throw new BadRequestException(
          this.i18n.t('chat.INVALID_CURSOR', {
            lang: I18nContext.current()?.lang ?? 'en',
          }),
        );
      }

      messageCursor = BigInt(cursor);

      if (messageCursor > 9223372036854775807n) {
        throw new BadRequestException(
          this.i18n.t('chat.INVALID_CURSOR', {
            lang: I18nContext.current()?.lang ?? 'en',
          }),
        );
      }
    }

    return this.chatservice.getMessageHistory(
      BigInt(request.user.id),
      BigInt(conversation_id),
      messageLimit,
      messageCursor,
    );
  }
}
