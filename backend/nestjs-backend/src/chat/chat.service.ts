import {
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { WsException } from '@nestjs/websockets';
import { PrismaClientKnownRequestError } from '@prisma/client/runtime/client';
import type { ConversationResponse } from '../common/types/conversation-response.type.js';
import { I18nService, I18nContext } from 'nestjs-i18n';

@Injectable()
export class ChatService {
  private readonly logger = new Logger(ChatService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly i18n: I18nService,
  ) {}

  // Public methods
  async verifyReceiver(receiverId: bigint): Promise<void> {
    // Validate PostgreSQL BIGINT range
    if (receiverId <= 0n || receiverId > 9223372036854775807n) {
      throw new WsException('Invalid receiver ID');
    }

    let receiver;

    try {
      receiver = await this.prisma.users.findUnique({
        where: {
          id: receiverId,
        },
        select: {
          id: true,
          deleted: true,
        },
      });
    } catch (err) {
      this.logger.error('PostgreSQL receiver lookup failed', err);

      if (
        err instanceof PrismaClientKnownRequestError &&
        err.code === 'P1001'
      ) {
        throw new WsException({
          statusCode: 503,
          message: 'Database temporarily unavailable',
        });
      }

      throw new WsException({
        statusCode: 500,
        message: 'An unexpected error occurred',
      });
    }

    if (!receiver || receiver.deleted) {
      throw new WsException('Receiver not found');
    }
  }

  async findOrCreateConversation(senderId: bigint, receiverId: bigint) {
    const { userId1, userId2 } = this.orderParticipants(senderId, receiverId);

    let conversation: {
      id: bigint;
      fk_user_id1: bigint;
      fk_user_id2: bigint;
      created_at: Date;
    } | null;

    const where = {
      fk_user_id1_fk_user_id2: {
        fk_user_id1: userId1,
        fk_user_id2: userId2,
      },
    };

    try {
      conversation = await this.prisma.conversations.upsert({
        where: where,

        update: {},

        create: {
          fk_user_id1: userId1,
          fk_user_id2: userId2,
        },
      });
    } catch (err) {
      // save orignal err for skip errors of linter ..
      let finalError = err;
      // Handle concurrent requests — P2002 example ali and ahmed send the first message in the same time !
      if (
        err instanceof PrismaClientKnownRequestError &&
        err.code === 'P2002'
      ) {
        try {
          conversation = await this.prisma.conversations.findUnique({
            where: where,
          });

          if (conversation) return conversation;
        } catch (lookuperr) {
          finalError = lookuperr;
        }
      }

      this.logger.error('PostgreSQL conversation lookup failed', finalError);

      if (
        finalError instanceof PrismaClientKnownRequestError &&
        finalError.code === 'P1001'
      ) {
        throw new WsException({
          statusCode: 503,
          message: 'Database temporarily unavailable',
        });
      }

      throw new WsException({
        statusCode: 500,
        message: 'An unexpected error occurred',
      });
    }

    return conversation;
  }

  async sendMessage(senderId: bigint, receiverId: bigint, content: string) {
    // check if receiver is exist ...
    await this.verifyReceiver(receiverId);

    const conversation = await this.findOrCreateConversation(
      senderId,
      receiverId,
    );
    // save the message and return result ...
    const message = await this.saveMessage(conversation.id, senderId, content);
    return message;
  }

  // methode for http req/res ...
  async getConversations(user_id: bigint): Promise<ConversationResponse[]> {
    let conversations;
    try {
      conversations = await this.prisma.conversations.findMany({
        where: {
          OR: [{ fk_user_id1: user_id }, { fk_user_id2: user_id }],
        },
        select: {
          id: true,
          user1: {
            select: {
              id: true,
              profile_image: true,
              deleted: true,
              normal_users: {
                select: {
                  username: true,
                },
              },
              ft_users: {
                select: {
                  username: true,
                },
              },
            },
          },
          user2: {
            select: {
              id: true,
              profile_image: true,
              deleted: true,
              normal_users: {
                select: {
                  username: true,
                },
              },
              ft_users: {
                select: {
                  username: true,
                },
              },
            },
          },
          messages: {
            orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
            take: 1,
            select: {
              id: true,
              body: true,
              fk_sender_id: true,
              created_at: true,
            },
          },
        },
      });
    } catch (err) {
      this.logger.error('PostgreSQL conversations lookup failed', err);

      if (
        err instanceof PrismaClientKnownRequestError &&
        err.code === 'P1001'
      ) {
        throw new ServiceUnavailableException(
          this.i18n.t('common.DATABASE_TEMPORARILY_UNAVAILABLE', {
            lang: I18nContext.current()?.lang ?? 'en',
          }),
        );
      }

      throw new InternalServerErrorException(
        this.i18n.t('common.UNEXPECTED_ERROR', {
          lang: I18nContext.current()?.lang ?? 'en',
        }),
      );
    }

    // creat valid respons for front-end ayba9i rbi dharnk awdi alfont t3dbtah ...
    const result = conversations.map((conversation) => {
      const participant =
        conversation.user1.id === user_id
          ? conversation.user2
          : conversation.user1;

      const username =
        participant.normal_users?.username ??
        participant.ft_users?.username ??
        null;

      const lastMessage = conversation.messages[0];

      return {
        conversationId: conversation.id.toString(),
        participant: {
          id: participant.id.toString(),
          username: username,
          profileImage: participant.profile_image,
          deleted: participant.deleted,
        },
        lastMessage: lastMessage
          ? {
              id: lastMessage.id.toString(),
              senderId: lastMessage.fk_sender_id.toString(),
              content: lastMessage.body,
              createdAt: lastMessage.created_at.toISOString(),
            }
          : null,
      };
    });

    // sort object base on date of last message new message should be exist at index 1
    result.sort((a, b) => {
      const dateA = a.lastMessage
        ? new Date(a.lastMessage.createdAt).getTime()
        : 0;

      const dateB = b.lastMessage
        ? new Date(b.lastMessage.createdAt).getTime()
        : 0;

      return dateB - dateA;
    });

    return result;
  }

  // get message history ...
  async getMessageHistory(
    user_id: bigint,
    conversation_id: bigint,
    limit: number,
    cursor?: bigint,
  ) {
    let conversation;

    try {
      conversation = await this.prisma.conversations.findUnique({
        where: {
          id: conversation_id,
        },
        select: {
          id: true,
          fk_user_id1: true,
          fk_user_id2: true,
        },
      });
      // console.log(conversation);
    } catch (err) {
      this.logger.error('PostgreSQL conversations lookup failed', err);

      if (
        err instanceof PrismaClientKnownRequestError &&
        err.code === 'P1001'
      ) {
        throw new ServiceUnavailableException(
          this.i18n.t('common.DATABASE_TEMPORARILY_UNAVAILABLE', {
            lang: I18nContext.current()?.lang ?? 'en',
          }),
        );
      }

      throw new InternalServerErrorException(
        this.i18n.t('common.UNEXPECTED_ERROR', {
          lang: I18nContext.current()?.lang ?? 'en',
        }),
      );
    }

    if (!conversation) {
      throw new NotFoundException(
        this.i18n.t('chat.CONVERSATION_NOT_FOUND', {
          lang: I18nContext.current()?.lang ?? 'en',
        }),
      );
    }

    if (
      conversation.fk_user_id1 !== user_id &&
      conversation.fk_user_id2 !== user_id
    ) {
      throw new ForbiddenException(
        this.i18n.t('chat.ACCESS_DENIED', {
          lang: I18nContext.current()?.lang ?? 'en',
        }),
      );
    }

    // get history of this conversatio ...
    let messages;

    try {
      // ghir bach nbasat wahd syntax jdid m39ad chwiya !

      const where: {
        fk_conversation_id: bigint;
        id?: { lt: bigint };
      } = {
        fk_conversation_id: conversation_id,
      };

      if (cursor !== undefined) {
        where.id = {
          lt: cursor,
        };
      }

      messages = await this.prisma.messages.findMany({
        where: where, // user where object
        orderBy: {
          id: 'desc',
        },
        take: limit + 1,
        select: {
          id: true,
          fk_sender_id: true,
          body: true,
          created_at: true,
        },
      });
    } catch (err) {
      this.logger.error('PostgreSQL messages lookup failed', err);

      if (
        err instanceof PrismaClientKnownRequestError &&
        err.code === 'P1001'
      ) {
        throw new ServiceUnavailableException(
          this.i18n.t('common.DATABASE_TEMPORARILY_UNAVAILABLE', {
            lang: I18nContext.current()?.lang ?? 'en',
          }),
        );
      }

      throw new InternalServerErrorException(
        this.i18n.t('common.UNEXPECTED_ERROR', {
          lang: I18nContext.current()?.lang ?? 'en',
        }),
      );
    }

    // check if we have rest messages ...
    const hasMore = messages.length > limit;

    const pageMessages = messages.slice(0, limit);
    let nextCursor: string | null = null;

    if (hasMore) {
      nextCursor = pageMessages[pageMessages.length - 1].id.toString();
    }
    // transformation for respons cus JSON don't accepts bigInt format ...
    const result = pageMessages.map((message) => {
      return {
        id: message.id.toString(),
        senderId: message.fk_sender_id.toString(),
        content: message.body,
        createdAt: message.created_at.toISOString(),
      };
    });

    return {
      messages: result,
      hasMore: hasMore,
      nextCursor: nextCursor,
    };
  }

  // Private methods
  private orderParticipants(
    senderId: bigint,
    receiverId: bigint,
  ): { userId1: bigint; userId2: bigint } {
    if (senderId === receiverId) {
      throw new WsException({
        statusCode: 400,
        message: 'You cannot send a message to yourself',
      });
    }

    if (senderId < receiverId) {
      return {
        userId1: senderId,
        userId2: receiverId,
      };
    }

    return {
      userId1: receiverId,
      userId2: senderId,
    };
  }

  private async saveMessage(
    conversationId: bigint,
    senderId: bigint,
    content: string,
  ) {
    let message: {
      id: bigint;
      created_at: Date;
      fk_conversation_id: bigint;
      fk_sender_id: bigint;
      body: string;
    };

    try {
      message = await this.prisma.messages.create({
        data: {
          fk_conversation_id: conversationId,
          fk_sender_id: senderId,
          body: content,
        },
      });
    } catch (err) {
      this.logger.error('PostgreSQL save message failed', err);
      if (
        err instanceof PrismaClientKnownRequestError &&
        err.code === 'P1001'
      ) {
        throw new WsException({
          statusCode: 503,
          message: 'Database temporarily unavailable',
        });
      }

      throw new WsException({
        statusCode: 500,
        message: 'An unexpected error occurred',
      });
    }

    return message;
  }
}
