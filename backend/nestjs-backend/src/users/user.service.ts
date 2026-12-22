import {
  Injectable,
  ConflictException,
  Logger,
  ServiceUnavailableException,
  InternalServerErrorException,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  UnauthorizedException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { Prisma } from '../generated/prisma/client.js';

import { CreateUserDataDto } from '../dto/CreateUserDataDto.js';
import { RedisService } from '../redis/redis.service.js';
import { PrismaClientKnownRequestError } from '@prisma/client/runtime/client';
import { MailService } from '../mail/mail.service.js';
import { UpdateProfileDto } from '../dto/update-profile.dto.js';
import type { ProfileResponse } from '../common/types/profile-response.type.js';
import { ChangePasswordDto } from '../dto/change-password.dto.js';
import * as bcrypt from 'bcrypt';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { SearchUserResponse } from '../common/types/search-user-response.type.js';
import { fileTypeFromBuffer } from 'file-type';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile, unlink } from 'node:fs/promises';
import { join, basename } from 'node:path';
import { I18nService, I18nContext } from 'nestjs-i18n';
import { passwordContainsUsername } from '../auth/custom-func/lib.js';

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);
  constructor(
    private readonly prisma: PrismaService,
    private readonly redisService: RedisService,
    private readonly mailservice: MailService,
    private readonly eventEmitter: EventEmitter2,
    private readonly i18n: I18nService,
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
          users: {
            select: {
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
  }

  async createUser(data: CreateUserDataDto) {
    try {
      const defultImage = `https://api.dicebear.com/9.x/avataaars/svg?seed=${data.username}`;
      const res = await this.prisma.users.create({
        data: {
          bio: '',
          profile_image: defultImage,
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
        message: this.i18n.t('auth.REGISTRATION_SUCCESS', {
          lang: I18nContext.current()?.lang ?? 'en',
        }),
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
  }

  async updateProfile(
    userId: bigint,
    data: UpdateProfileDto,
  ): Promise<ProfileResponse> {
    if (data.username === null || data.bio === null) {
      throw new BadRequestException(
        this.i18n.t('user.PROFILE_FIELDS_CANNOT_BE_NULL', {
          lang: I18nContext.current()?.lang ?? 'en',
        }),
      );
    }

    if (data.username === undefined && data.bio === undefined) {
      throw new BadRequestException(
        this.i18n.t('user.NO_FIELDS_PROVIDED', {
          lang: I18nContext.current()?.lang ?? 'en',
        }),
      );
    }

    const user = await this.findById(userId);

    if (!user || user.deleted) {
      throw new NotFoundException(
        this.i18n.t('auth.USER_NOT_FOUND', {
          lang: I18nContext.current()?.lang ?? 'en',
        }),
      );
    }

    if (user.ft_users && data.username) {
      throw new ForbiddenException(
        this.i18n.t('user.FORTY_TWO_USERNAME_CHANGE_FORBIDDEN', {
          lang: I18nContext.current()?.lang ?? 'en',
        }),
      );
    }

    if (data.username && data.username !== user.normal_users?.username) {
      const existingUser = await this.findByUsername(data.username);

      if (existingUser) {
        throw new ConflictException(
          this.i18n.t('auth.USERNAME_ALREADY_TAKEN', {
            lang: I18nContext.current()?.lang ?? 'en',
          }),
        );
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
          throw new ConflictException(
            this.i18n.t('auth.USERNAME_ALREADY_TAKEN', {
              lang: I18nContext.current()?.lang ?? 'en',
            }),
          );
        }

        if (err.code === 'P2025') {
          throw new NotFoundException(
            this.i18n.t('auth.USER_NOT_FOUND', {
              lang: I18nContext.current()?.lang ?? 'en',
            }),
          );
        }

        if (err.code === 'P1001') {
          throw new ServiceUnavailableException(
            this.i18n.t('common.DATABASE_TEMPORARILY_UNAVAILABLE', {
              lang: I18nContext.current()?.lang ?? 'en',
            }),
          );
        }
      }

      throw new InternalServerErrorException(
        this.i18n.t('common.UNEXPECTED_ERROR', {
          lang: I18nContext.current()?.lang ?? 'en',
        }),
      );
    }

    // update redis cache ...
    const oldUsername = user.normal_users?.username;
    const newUsername = updateUser.normal_users?.username;

    if (oldUsername && newUsername && oldUsername !== newUsername) {
      try {
        if (this.redisService.client.isReady) {
          await this.redisService.client
            .multi() // for exec plusure cmds in one cmd {Transactions1 and 2 and 3 ...}
            .sRem('names', oldUsername) // remove old name in our list names
            .sAdd('names', newUsername) // set new username in our list names
            .exec(); // exec our Transactions exec use await methode for bloce section of updateprofile to save the changes
        }
      } catch (error: unknown) {
        this.logger.error(
          'Redis cache update failed after profile update',
          error,
        );
      }
    }

    return {
      id: updateUser.id.toString(),
      username:
        updateUser.normal_users?.username ??
        updateUser.ft_users?.username ??
        null,
      profileImage: updateUser.profile_image,
      bio: updateUser.bio,
    };
  }

  // this methode for change password i need get hashed pass ..
  async findByIdForAuth(userId: bigint) {
    try {
      return await this.prisma.users.findUnique({
        where: {
          id: userId,
        },
        select: {
          id: true,
          deleted: true,
          normal_users: {
            select: {
              mail: true,
              passwd: true,
              username: true,
            },
          },
        },
      });
    } catch (err: unknown) {
      this.logger.error('User authentication lookup failed', err);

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
  }

  async changePassword(userId: bigint, data: ChangePasswordDto) {
    const user = await this.findByIdForAuth(userId);

    if (!user || user.deleted) {
      throw new NotFoundException(
        this.i18n.t('auth.USER_NOT_FOUND', {
          lang: I18nContext.current()?.lang ?? 'en',
        }),
      );
    }

    if (!user.normal_users) {
      throw new ForbiddenException(
        this.i18n.t('user.FORTY_TWO_PASSWORD_CHANGE_FORBIDDEN', {
          lang: I18nContext.current()?.lang ?? 'en',
        }),
      );
    }

    const isPasswordValid = await bcrypt.compare(
      data.currentPassword,
      user.normal_users.passwd,
    );

    if (!isPasswordValid) {
      throw new UnauthorizedException(
        this.i18n.t('user.INCORRECT_CURRENT_PASSWORD', {
          lang: I18nContext.current()?.lang ?? 'en',
        }),
      );
    }

    if (await bcrypt.compare(data.newPassword, user.normal_users.passwd)) {
      throw new BadRequestException(
        this.i18n.t('auth.SAME_PASSWORD', {
          lang: I18nContext.current()?.lang ?? 'en',
        }),
      );
    }

    if (passwordContainsUsername(data.newPassword, user.normal_users.username)) {
      throw new BadRequestException(
        this.i18n.t('auth.PASSWORD_CONTAINS_USERNAME', {
          lang: I18nContext.current()?.lang ?? 'en',
        }),
      );
    }

    const newPasswordHash = await bcrypt.hash(data.newPassword, 12);

    await this.updateUserPassword(user.normal_users.mail, newPasswordHash);

    return {
      message: this.i18n.t('user.PASSWORD_UPDATE_SUCCESS', {
        lang: I18nContext.current()?.lang ?? 'en',
      }),
    };
  }

  // delete account service
  async deleteAccount(userId: bigint) {
    const user = await this.findById(userId);

    if (!user || user.deleted) {
      throw new NotFoundException(
        this.i18n.t('auth.USER_NOT_FOUND', {
          lang: I18nContext.current()?.lang ?? 'en',
        }),
      );
    }

    try {
      await this.prisma.$transaction([
        this.prisma.users.update({
          where: {
            id: userId,
            deleted: false,
          },
          data: {
            deleted: true,
          },
        }),

        this.prisma.refresh_sessions.deleteMany({
          where: {
            fk_user_id: userId,
          },
        }),
      ]);
    } catch (error: unknown) {
      this.logger.error('Account deletion failed', error);

      if (error instanceof PrismaClientKnownRequestError) {
        if (error.code === 'P2025') {
          throw new NotFoundException(
            this.i18n.t('auth.USER_NOT_FOUND', {
              lang: I18nContext.current()?.lang ?? 'en',
            }),
          );
        }

        if (error.code === 'P1001') {
          throw new ServiceUnavailableException(
            this.i18n.t('common.DATABASE_TEMPORARILY_UNAVAILABLE', {
              lang: I18nContext.current()?.lang ?? 'en',
            }),
          );
        }
      }

      throw new InternalServerErrorException(
        this.i18n.t('common.UNEXPECTED_ERROR', {
          lang: I18nContext.current()?.lang ?? 'en',
        }),
      );
    }

    this.eventEmitter.emit('user.deleted', {
      user_id: userId,
    });

    return {
      message: this.i18n.t('user.ACCOUNT_DELETE_SUCCESS', {
        lang: I18nContext.current()?.lang ?? 'en',
      }),
    };
  }

  async searchUsers(
    userId: bigint,
    username: string,
  ): Promise<SearchUserResponse[]> {
    // .replace(target, replacement);
    const prefix = username.replace(/_/g, '\\_'); // for special caracters that we have in the postgress

    try {
      const users = await this.prisma.users.findMany({
        where: {
          deleted: false,
          id: {
            not: userId,
          },
          OR: [
            {
              normal_users: {
                username: {
                  contains: prefix,
                  mode: 'insensitive',
                },
              },
            },
            {
              ft_users: {
                username: {
                  contains: prefix,
                  mode: 'insensitive',
                },
              },
            },
          ],
        },
        select: {
          id: true,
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
        orderBy: {
          id: 'asc',
        },
        take: 20,
      });

      // Get peer records for the searched users
      const userIds = users.map((user) => user.id);

      const peers = await this.prisma.peers.findMany({
        where: {
          OR: [
            {
              fk_peer_id1: userId,
              fk_peer_id2: { in: userIds },
            },
            {
              fk_peer_id1: { in: userIds },
              fk_peer_id2: userId,
            },
          ],
        },
        select: {
          fk_peer_id1: true,
          fk_peer_id2: true,
        },
      });

      // Extract peer IDs
      const peerIds = new Set(
        peers.map((peer) =>
          peer.fk_peer_id1 === userId ? peer.fk_peer_id2 : peer.fk_peer_id1,
        ),
      );

      return users.map((user) => ({
        id: user.id.toString(),
        username:
          user.normal_users?.username ?? user.ft_users?.username ?? null,
        profileImage: user.profile_image,
        peer: peerIds.has(user.id),
      }));
    } catch (error: unknown) {
      this.logger.error('User search failed', error);

      if (
        error instanceof PrismaClientKnownRequestError &&
        error.code === 'P1001'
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
  }

  // upload image

  async uploadOwnAvatar(userId: bigint, file: Express.Multer.File) {
    const user = await this.findById(userId);

    if (!user || user.deleted) {
      throw new NotFoundException(
        this.i18n.t('auth.USER_NOT_FOUND', {
          lang: I18nContext.current()?.lang ?? 'en',
        }),
      );
    }

    // just detect type origin of file cus we can change the forma of doc.pf to image.png for example ...

    const type_detect = await fileTypeFromBuffer(file.buffer).catch(
      () => undefined,
    ); // in the image we have some magic nubers (bits) that detect forma of file

    const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
    if (
      !type_detect ||
      !allowedTypes.has(type_detect.mime) ||
      type_detect.mime !== file.mimetype
    ) {
      throw new BadRequestException(
        this.i18n.t('user.INVALID_IMAGE_FORMAT', {
          lang: I18nContext.current()?.lang ?? 'en',
        }),
      );
    }

    // Prepare upload path
    const uploadDir = process.env.AVATAR_UPLOAD_DIR || './avatars';

    // Delete previous profile image
    const oldAvatar = user.profile_image;
    const avatarPrefix = '/api/avatar/';

    if (oldAvatar.startsWith(avatarPrefix)) {
      const oldFilename = oldAvatar.slice(avatarPrefix.length);
      // check basename
      if (oldFilename && basename(oldFilename) === oldFilename) {
        const oldFilePath = join(uploadDir, oldFilename);
        console.log(oldFilePath);
        await unlink(oldFilePath).catch((error) => {
          if (error.code !== 'ENOENT') {
            this.logger.error('Old avatar cleanup failed', error);
          }
        });
      }
    }

    // Prepare filename and paths
    const extension = type_detect.ext;
    const filename = `${user.normal_users?.username ?? user.ft_users?.username}.${extension}`;
    const newFilePath = join(uploadDir, filename);
    const profileImage = `/api/avatar/${filename}`;

    try {
      await mkdir(uploadDir, { recursive: true });
      await writeFile(newFilePath, file.buffer, {
        flag: 'w',
      });
    } catch (err) {
      this.logger.error('Avatar storage failed', err);
      throw new InternalServerErrorException(
        this.i18n.t('user.PROFILE_IMAGE_SAVE_FAILED', {
          lang: I18nContext.current()?.lang ?? 'en',
        }),
      );
    }

    // update path in the database ...
    try {
      await this.prisma.users.update({
        where: {
          id: userId,
          deleted: false,
        },
        data: {
          profile_image: profileImage,
        },
      });
    } catch (err) {
      // cleanup image in the local storege cuse data base is failed to save the path
      await unlink(newFilePath).catch((err) => {
        this.logger.error('Avatar cleanup failed', err);
      });
      this.logger.error('Avatar database update failed', err);
      if (err instanceof PrismaClientKnownRequestError) {
        if (err.code === 'P2025') {
          throw new NotFoundException(
            this.i18n.t('auth.USER_NOT_FOUND', {
              lang: I18nContext.current()?.lang ?? 'en',
            }),
          );
        }

        if (err.code === 'P1001') {
          throw new ServiceUnavailableException(
            this.i18n.t('common.DATABASE_TEMPORARILY_UNAVAILABLE', {
              lang: I18nContext.current()?.lang ?? 'en',
            }),
          );
        }
      }

      throw new InternalServerErrorException(
        this.i18n.t('common.UNEXPECTED_ERROR', {
          lang: I18nContext.current()?.lang ?? 'en',
        }),
      );
    }

    // // Delete previous profile image
    // const oldAvatar = user.profile_image;
    // const avatarPrefix = '/api/avatar/';

    // if (oldAvatar.startsWith(avatarPrefix)) {
    //   const oldFilename = oldAvatar.slice(avatarPrefix.length);
    //   // check basename
    //   if (oldFilename && basename(oldFilename) === oldFilename) {
    //     const oldFilePath = join(uploadDir, oldFilename);
    //     console.log(oldFilePath);
    //     await unlink(oldFilePath).catch((error) => {
    //       if (error.code !== 'ENOENT') {
    //         this.logger.error('Old avatar cleanup failed', error);
    //       }
    //     });
    //   }
    // }

    return { profileImage };
  }
}
