import {
  Injectable,
  ServiceUnavailableException,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { PrismaClientKnownRequestError } from '@prisma/client/runtime/client';

@Injectable()
export class SessionService {
  private readonly logger = new Logger(SessionService.name);
  constructor(private readonly prisma: PrismaService) {}

  async createSession(data: {
    userId: bigint;
    jti: string;
    tokenHash: string;
    expiresAt: Date;
  }) {
    try {
      return await this.prisma.refresh_sessions.create({
        data: {
          fk_user_id: data.userId,
          token_hash: data.tokenHash,
          expires_at: data.expiresAt,
          jti: data.jti,
        },
      });
    } catch (err) {
      this.logger.error('Failed to create session', err);
      throw new ServiceUnavailableException('Database temporarily unavailable');
    }
  }
  async findSessionsByUserId(id: bigint) {
    // check if the token exist for creat new token !
    try {
      return await this.prisma.refresh_sessions.findMany({
        where: {
          fk_user_id: id,
        },
      });
    } catch (err) {
      this.logger.error('Failed to create session', err);
      throw new ServiceUnavailableException('Database temporarily unavailable');
    }
  }

  async findSessionByJti(jti: string) {
    try {
      return await this.prisma.refresh_sessions.findUnique({
        where: {
          jti: jti,
        },
      });
    } catch (err) {
      this.logger.error('Failed to get jti', err);
      throw new ServiceUnavailableException('Database temporarily unavailable');
    }
  }
  async rotateSession(
    data: {
      jti: string;
      tokenHash: string;
      expiresAt: Date;
    },
    sessionid: bigint,
    old_jti: string,
  ) {
    let object;
    try {
      object = await this.prisma.refresh_sessions.updateMany({
        where: {
          id: sessionid,
          jti: old_jti,
        },
        data: {
          jti: data.jti,
          token_hash: data.tokenHash,
          expires_at: data.expiresAt,
        },
      });
    } catch (err) {
      this.logger.error('Failed to update session', err);
      throw new ServiceUnavailableException('Database temporarily unavailable');
    }
    if (object.count !== 1) {
      throw new UnauthorizedException('Session expired or already rotated');
    }
  }
  // updateSession()
  async deleteSession(jti: string, userId: bigint) {
    try {
      return await this.prisma.refresh_sessions.delete({
        where: {
          fk_user_id: userId,
          jti: jti,
        },
      });
    } catch (err) {
      // this check if the user send tow req of logout at the same time ...
      if (
        err instanceof PrismaClientKnownRequestError &&
        err.code === 'P2025'
      ) {
        return null;
      }
      // and this for err in the connection with postgresql ...
      this.logger.error('Failed to delete session', err);
      throw new ServiceUnavailableException('Database temporarily unavailable');
    }
  }
}
