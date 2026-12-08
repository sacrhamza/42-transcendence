import {
  Injectable,
  ConflictException,
  Logger,
  ServiceUnavailableException,
  InternalServerErrorException,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { Prisma } from '../generated/prisma/client.js';

import { CreateUserDataDto } from '../dto/CreateUserDataDto.js';
import { RedisService } from '../redis/redis.service.js';
import { PrismaClientKnownRequestError } from '@prisma/client/runtime/client';
import { MailService } from '../mail/mail.service.js';
import { UpdateProfileDto } from '../dto/update-profile.dto.js';

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);
  constructor(
    private readonly prisma: PrismaService,
    private readonly redisService: RedisService,
    private readonly mailservice: MailService,
  ) {}

  // find
  async findByUsername(username: string) {
    try {
      return await this.prisma.normal_users.findUnique({
        where: { username: username },
      });
    } catch (err: unknown) {
      this.logger.error('PostgreSQL username lookup failed', err);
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
  }

  async findByEmail(email: string) {
    try {
      return await this.prisma.normal_users.findUnique({
        where: {
          mail: email,
        },
        select: {
          mail: true,
          username: true,
        },
      });
    } catch (err: unknown) {
      this.logger.error('PostgreSQL username lookup failed', err);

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
  }

  async findByEmailForAuth(email: string) {
    try {
      return await this.prisma.normal_users.findUnique({
        where: {
          mail: email,
        },
        select: {
          passwd: true,
          username: true,
          mail: true,
          // fk_user_id:true,
          users: {
            select: {
              id: true,
              deleted: true,
            },
          },
        },
      });
    } catch (err: unknown) {
      this.logger.error('PostgreSQL username lookup failed', err);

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
  }

  async createUser(data: CreateUserDataDto) {
    try {
      const res = await this.prisma.users.create({
        data: {
          bio: '',
          normal_users: {
            create: {
              mail: data.email,
              passwd: data.passwordHash,
              username: data.username,
            },
          },
        },
        select: {
          id: true,
        },
      });

      // set list for caching ...
      try {
        if (this.redisService.client.isReady) {
          await this.redisService.client.sAdd('names', data.username);
          await this.redisService.client.sAdd('mails', data.email);
        }
      } catch (error: unknown) {
        this.logger.error(
          'Redis cache update failed after user creation',
          error,
        );
      }

      return {
        message: 'User registered successfully',
        userId: res.id.toString(),
        email: data.email,
        username: data.username,
      };
    } catch (error: unknown) {
      // if (
      //   error instanceof Prisma.PrismaClientKnownRequestError &&
      //   error.code === 'P2002'
      // ) {
      //   throw new ConflictException('Username or email already registered');
      // }
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        (error.code === 'P1001' || error.code === 'P1002')
      ) {
        // send msg 3lam fih user ...
        await this.mailservice.send_try_registreation(
          data.email,
          data.username,
        );
        throw new ServiceUnavailableException(
          'Database temporarily unavailable',
        );
      }
      throw new InternalServerErrorException('An unexpected error occurred');
    }
  }

  // for 42 accounts ...

  async findUserByFortyTowId(intra_id: bigint) {
    try {
      return await this.prisma.ft_users.findUnique({
        where: {
          intra_id: intra_id,
        },
        select: {
          intra_id: true,
          username: true,
          users: {
            select: {
              id: true,
              deleted: true,
            },
          },
        },
      });
    } catch (err: unknown) {
      this.logger.error('PostgreSQL username lookup failed', err);
      // ila tra chy mochkil ...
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
  }

  async createUserFortyTow(data: {
    intraId: bigint;
    username: string;
    profileImage: string | null;
    email: string | null;
  }) {
    try {
      return await this.prisma.users.create({
        data: {
          bio: '',
          profile_image: data.profileImage ?? undefined,

          ft_users: {
            create: {
              intra_id: data.intraId,
              username: data.username,
            },
          },
        },
        select: {
          id: true,
          deleted: true,
          ft_users: {
            select: {
              username: true,
              intra_id: true,
            },
          },
        },
      });
    } catch (err: unknown) {
      this.logger.error('Failed to create 42 user', err);
      if (data.email) {
        await this.mailservice.sendFortyTwoRegistrationFailure(
          data.email,
          data.username,
        );
      }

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
  }

  async updateUserPassword(email: string, newPasswordHash: string) {
    try {
      await this.prisma.normal_users.update({
        where: {
          mail: email,
        },
        data: {
          passwd: newPasswordHash,
        },
      });
    } catch (err: unknown) {
      this.logger.error('Failed to update user password', err);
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
  }

  // that for users profile informations services GET PATCH DELETE ...

  async findById(userId: bigint) {
    try {
      return await this.prisma.users.findUnique({
        where: {
          id: userId,
        },
        select: {
          id: true,
          profile_image: true,
          bio: true,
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
      });
    } catch (err) {
      this.logger.error('PostgreSQL userInfo lookup failed', err);
      // ila tra chy mochkil ...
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
  }

  async updateProfile(userId: bigint, data: UpdateProfileDto) {
    if (
      data.username === null ||
      data.bio === null ||
      data.profileImage === null
    ) {
      throw new BadRequestException('Profile fields cannot be null');
    }

    if (
      data.username === undefined &&
      data.bio === undefined &&
      data.profileImage === undefined
    ) {
      throw new BadRequestException('No fields provided for update');
    }

    const user = await this.findById(userId);

    if (!user || user.deleted) {
      throw new NotFoundException('User not found');
    }

    if (user.ft_users && data.username) {
      throw new ForbiddenException('42 users cannot change their username');
    }

    if (data.username && data.username !== user.normal_users?.username) {
      const existingUser = await this.findByUsername(data.username);

      if (existingUser) {
        throw new ConflictException('Username already in use');
      }
    }

    let updateUser;
    try {
      updateUser = await this.prisma.users.update({
        where: {
          id: userId,
          deleted: false,
        },

        data: {
          bio: data.bio,
          profile_image: data.profileImage,
          ...(data.username && {
            normal_users: {
              update: {
                username: data.username,
              },
            },
          }),
        },
        select: {
          id: true,
          bio: true,
          profile_image: true,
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
      });
    } catch (err) {
      this.logger.error('Profile update failed', err);

      if (err instanceof PrismaClientKnownRequestError) {
        if (err.code === 'P2002') {
          throw new ConflictException('Username already in use');
        }

        if (err.code === 'P2025') {
          throw new NotFoundException('User not found');
        }

        if (err.code === 'P1001') {
          throw new ServiceUnavailableException(
            'Database temporarily unavailable',
          );
        }
      }

      throw new InternalServerErrorException('An unexpected error occurred');
    }

    return updateUser;
  }
}
