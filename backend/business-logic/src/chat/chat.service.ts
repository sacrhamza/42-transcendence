import {
  Injectable,
  InternalServerErrorException,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { WsException } from '@nestjs/websockets';
import { PrismaClientKnownRequestError } from '@prisma/client/runtime/client';

@Injectable()
export class ChatService {
  private readonly logger = new Logger(ChatService.name);

  constructor(private readonly prisma: PrismaService) {}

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
  async getConversations(user_id: bigint) {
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
        },
      });
    } catch (err) {
      this.logger.error('PostgreSQL conversations lookup failed', err);

      if (
        err instanceof PrismaClientKnownRequestError &&
        err.code === 'P1001'
      ) {
        throw new ServiceUnavailableException(
          'Database temporarily unavailable',
        );
      }

      throw new InternalServerErrorException('An unexpected error occurred');
    }
    for (const conversation of conversations) {
      if (conversation.user1.id === user_id) {
        console.log(conversation.user2);
      } else {
        console.log(conversation.user1);
      }
    }

    return conversations;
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
