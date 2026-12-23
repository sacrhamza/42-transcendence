import {
  BadRequestException,
  Injectable,
  ConflictException,
  UnauthorizedException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { RegisterDto } from '../dto/RegisterDto.js';
import { passwordContainsUsername } from './custom-func/lib.js';
import { UsersService } from '../users/user.service.js';
import { EmailVerificationService } from '../email-verification/email-verification.service.js';
import { RedisService } from '../redis/redis.service.js';
import { LoginDto } from '../dto/LogingDto.js';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { SecretsService } from '../Secrets/secrets.service.js';
import { randomUUID } from 'node:crypto';
import { SessionService } from './SessionService/session.service.js';
import { FortyTowUserDto } from '../dto/forytowuserdto.js';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileTypeFromBuffer } from 'file-type';
import { I18nService, I18nContext } from 'nestjs-i18n';

@Injectable()
export class AuthService {
  jwt_access_secret: string;
  jwt_refresh_secret: string;
  constructor(
    private readonly userservice: UsersService,
    private readonly emailverification: EmailVerificationService,
    private readonly redisService: RedisService,
    private readonly jwtservice: JwtService,
    private readonly secretsserver: SecretsService,
    private readonly sesstionservice: SessionService,
    private readonly eventEmitter: EventEmitter2,
    private readonly i18n: I18nService,
  ) {
    this.jwt_access_secret = this.secretsserver.jwt_access_secret;
    this.jwt_refresh_secret = this.secretsserver.jwt_refresh_secret;
  }

  async registerNewUser(data: RegisterDto, baseUrl: string) {
    // additional check for if the password username
    if (passwordContainsUsername(data.password, data.username))
      throw new BadRequestException(
        this.i18n.t('auth.PASSWORD_CONTAINS_USERNAME', {
          lang: I18nContext.current()?.lang ?? 'en',
        }),
      );

    let nameExist: number = 0;
    let mailExist: number = 0;
    // check if database aviliable ...
    if (this.redisService.client.isReady) {
      try {
        nameExist = await this.redisService.client.sIsMember(
          'names',
          data.username,
        );
      } catch {}
      try {
        mailExist = await this.redisService.client.sIsMember(
          'mails',
          data.email,
        );
      } catch {}
    }
    if (nameExist)
      throw new ConflictException(
        this.i18n.t('auth.USER_ALREADY_REGISTERED', {
          lang: I18nContext.current()?.lang ?? 'en',
        }),
      );
    if (mailExist)
      throw new ConflictException(
        this.i18n.t('auth.EMAIL_ALREADY_REGISTERED', {
          lang: I18nContext.current()?.lang ?? 'en',
        }),
      );

    // check database
    // check if this username already taken !
    const existingUsername = await this.userservice.findByUsername(
      data.username,
    );
    if (existingUsername)
      throw new ConflictException(
        this.i18n.t('auth.USERNAME_ALREADY_TAKEN', {
          lang: I18nContext.current()?.lang ?? 'en',
        }),
      );
    const existingEmail = await this.userservice.findByEmail(data.email);
    if (existingEmail)
      throw new ConflictException(
        this.i18n.t('auth.EMAIL_ALREADY_REGISTERED', {
          lang: I18nContext.current()?.lang ?? 'en',
        }),
      );

    // creat pendingregistration ...
    await this.emailverification.createPendingRegistration(data, baseUrl);
    return {
      message: this.i18n.t('auth.CHECK_EMAIL', {
        lang: I18nContext.current()?.lang ?? 'en',
      }),
    };
  }

  async verifyEmail(token: string) {
    return this.emailverification.verifyEmail(token);
  }

  async login(data: LoginDto) {
    const user = await this.userservice.findByEmailForAuth(data.email);
    if (!user)
      throw new UnauthorizedException(
        this.i18n.t('auth.INVALID_CREDENTIALS', {
          lang: I18nContext.current()?.lang ?? 'en',
        }),
      );

    // we should check also if the user is deleted or not !
    if (user.users.deleted)
      throw new ForbiddenException(
        this.i18n.t('auth.ACCOUNT_DEACTIVATED', {
          lang: I18nContext.current()?.lang ?? 'en',
        }),
      );

    const is_valid_pass = await bcrypt.compare(data.password, user.passwd);
    if (!is_valid_pass)
      throw new UnauthorizedException(
        this.i18n.t('auth.INVALID_CREDENTIALS', {
          lang: I18nContext.current()?.lang ?? 'en',
        }),
      );

    // const unique_jti = randomUUID();

    // refresh token is the first cus i need the session_id for chat getway !
    const refreshToken = await this.jwtservice.signAsync(
      {
        sub: user.users.id.toString(),
        jti: randomUUID(),
        role: 'normal_user',
      },
      {
        secret: this.jwt_refresh_secret,
        expiresIn: '7d',
      },
    );
    // generate my data that i need for my session managment !
    const pylode = this.jwtservice.decode<{
      sub: string;
      jti: string;
      iat: number;
      exp: number;
    }>(refreshToken);

    const exp_at = new Date(pylode.exp * 1000);
    const hashed_token = await bcrypt.hash(refreshToken, 12);
    const session = await this.sesstionservice.createSession({
      userId: user.users.id,
      jti: pylode.jti,
      tokenHash: hashed_token,
      expiresAt: exp_at,
    });

    const accessToken = await this.jwtservice.signAsync(
      {
        sub: user.users.id.toString(),
        session_id: session.id.toString(),
        role: 'normal_user',
      },
      {
        secret: this.jwt_access_secret,
        expiresIn: '5m',
      },
    );

    return {
      accessToken,
      refreshToken,
    };
  }

  async refresh(refreshToken: string) {
    let pylode: {
      sub: string;
      jti: string;
      exp: number;
      role: string;
    };
    try {
      pylode = await this.jwtservice.verifyAsync<{
        sub: string;
        jti: string;
        exp: number;
        role: string;
      }>(refreshToken, {
        secret: this.jwt_refresh_secret,
      });
    } catch {
      throw new UnauthorizedException(
        this.i18n.t('auth.INVALID_REFRESH_TOKEN', {
          lang: I18nContext.current()?.lang ?? 'en',
        }),
      );
    }

    const session = await this.sesstionservice.findSessionByJti(pylode.jti);
    if (!session)
      throw new UnauthorizedException(
        this.i18n.t('auth.INVALID_REFRESH_TOKEN', {
          lang: I18nContext.current()?.lang ?? 'en',
        }),
      );

    // Verify session ownership and expiration
    if (
      session.fk_user_id.toString() !== pylode.sub ||
      session.expires_at <= new Date()
    ) {
      throw new UnauthorizedException(
        this.i18n.t('auth.INVALID_REFRESH_TOKEN', {
          lang: I18nContext.current()?.lang ?? 'en',
        }),
      );
    }

    const verify = await bcrypt.compare(refreshToken, session.token_hash);
    if (!verify)
      throw new UnauthorizedException(
        this.i18n.t('auth.INVALID_REFRESH_TOKEN', {
          lang: I18nContext.current()?.lang ?? 'en',
        }),
      );

    const newAccessToken = await this.jwtservice.signAsync(
      { sub: pylode.sub, session_id: session.id.toString(), role: pylode.role },
      {
        secret: this.jwt_access_secret,
        expiresIn: '5m',
      },
    );

    const new_jti: string = randomUUID();
    const newRefreshToken = await this.jwtservice.signAsync(
      {
        sub: pylode.sub,
        jti: new_jti,
        exp: pylode.exp,
        role: pylode.role,
      },
      {
        secret: this.jwt_refresh_secret,
      },
    );

    const hashed_new_refresh_token = await bcrypt.hash(newRefreshToken, 12);

    // converte old expiration to mils socend
    const exp: Date = new Date(pylode.exp * 1000);

    await this.sesstionservice.rotateSession(
      {
        jti: new_jti,
        tokenHash: hashed_new_refresh_token,
        expiresAt: exp,
      },
      session.id,
      session.jti,
    );
    return {
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
      refreshExpiresAt: exp,
    };
  }

  async logout(refresh_token: string) {
    let pylode: {
      sub: string;
      jti: string;
    };
    try {
      pylode = await this.jwtservice.verifyAsync<{ sub: string; jti: string }>(
        refresh_token,
        {
          secret: this.jwt_refresh_secret,
        },
      );
    } catch {
      return;
    }

    const session = await this.sesstionservice.deleteSession(
      pylode.jti,
      BigInt(pylode.sub),
    );

    if (!session) return;
    this.eventEmitter.emit('session.revoked', {
      session_id: session.id,
    });
  }

  // that's for register 42 acounts ...
  async continueWith42(data: FortyTowUserDto) {
    const find_user = await this.userservice.findUserByFortyTowId(data.intraId);
    let user_id: bigint;
    // user find so we should just check if account is not desactivated and create
    if (find_user) {
      // LOGIN: User existe
      if (find_user.users.deleted)
        throw new ForbiddenException(
          this.i18n.t('auth.ACCOUNT_DEACTIVATED', {
            lang: I18nContext.current()?.lang ?? 'en',
          }),
        );
      user_id = find_user.users.id;
    } else {
      // REGISTER: Create new 42 user
      let avatarPath: string = `https://api.dicebear.com/9.x/avataaars/svg?seed=${data.username}`; // hna khas nhdro m3a devops ala defultimage

      if (data.profileImage) {
        try {
          avatarPath = await this.download42Avatar(
            data.profileImage,
            data.accessToken,
            data.username,
          );
        } catch (error) {
          console.error('Failed to download 42 avatar', error);
        }
      }

      const newuser = await this.userservice.createUserFortyTow({
        intraId: data.intraId,
        username: data.username,
        profileImage: avatarPath,
        email: data.email,
      });

      user_id = newuser.id;
    }

    const jti = randomUUID();

    const refresh_Token = await this.jwtservice.signAsync(
      {
        sub: user_id.toString(),
        jti: jti,
        role: '42_user',
      },
      {
        secret: this.jwt_refresh_secret,
        expiresIn: '7d',
      },
    );

    const pylode: {
      jti: string;
      exp: number;
    } = this.jwtservice.decode<{
      jti: string;
      exp: number;
    }>(refresh_Token);
    const exp = new Date(pylode.exp * 1000);

    const hashed_token = await bcrypt.hash(refresh_Token, 12);
    const session = await this.sesstionservice.createSession({
      userId: user_id,
      jti: pylode.jti,
      tokenHash: hashed_token,
      expiresAt: exp,
    });

    const access_Token = await this.jwtservice.signAsync(
      {
        sub: user_id.toString(),
        session_id: session.id.toString(),
        role: '42_user',
      },
      {
        secret: this.jwt_access_secret,
        expiresIn: '5m',
      },
    );

    return {
      accessToken: access_Token,
      refreshToken: refresh_Token,
      refreshExpiresAt: exp,
    };
  }

  // service for the generate and send resetPassword email ...
  async forgotPassword(email: string, baseUrl: string) {
    const check_user = await this.userservice.findByEmail(email);
    if (!check_user || check_user.users.deleted) return;
    // create a service that generate a token in the redis
    await this.emailverification.createPendingForgotPassword(
      check_user.mail,
      check_user.username,
      baseUrl,
    );
  }

  async resetPassword(token: string, newPassword: string) {
    if (!token)
      throw new BadRequestException(
        this.i18n.t('auth.RESET_TOKEN_REQUIRED', {
          lang: I18nContext.current()?.lang ?? 'en',
        }),
      );
    if (!newPassword)
      throw new BadRequestException(
        this.i18n.t('auth.NEW_PASSWORD_REQUIRED', {
          lang: I18nContext.current()?.lang ?? 'en',
        }),
      );
    const email = await this.emailverification.verifyForgotPasswordToken(token);
    const user = await this.userservice.findByEmailForAuth(email);
    if (!user || user.users.deleted)
      throw new NotFoundException(
        this.i18n.t('auth.USER_NOT_FOUND', {
          lang: I18nContext.current()?.lang ?? 'en',
        }),
      );

    const is_same_password = await bcrypt.compare(newPassword, user.passwd);
    if (is_same_password)
      throw new BadRequestException(
        this.i18n.t('auth.SAME_PASSWORD', {
          lang: I18nContext.current()?.lang ?? 'en',
        }),
      );

    if (passwordContainsUsername(newPassword, user.username))
      throw new BadRequestException(
        this.i18n.t('auth.PASSWORD_CONTAINS_USERNAME', {
          lang: I18nContext.current()?.lang ?? 'en',
        }),
      );

    const passwordHash = await bcrypt.hash(newPassword, 12);
    await this.userservice.updateUserPassword(user.mail, passwordHash);
  }

  // this for downlode image of intra if provade it
  private async download42Avatar(
    imageUrl: string,
    accessToken: string,
    username: string,
  ): Promise<string> {
    const response = await fetch(imageUrl, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      signal: AbortSignal.timeout(5000),
      redirect: 'error',
    });

    if (!response.ok) {
      throw new Error(`42 CDN returned ${response.status}`);
    }

    const imageBuffer = Buffer.from(await response.arrayBuffer());
    if (imageBuffer.length === 0 || imageBuffer.length > 2 * 1024 * 1024) {
      throw new Error('Invalid image size');
    }

    const type_detect = await fileTypeFromBuffer(imageBuffer);
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];

    if (!type_detect || !allowedTypes.includes(type_detect.mime)) {
      throw new Error('Unsupported image format');
    }
    // Generate unique filename
    const filename = `${username}.${type_detect.ext}`;

    const uploadDir = process.env.AVATAR_UPLOAD_DIR ?? './avatars';
    await mkdir(uploadDir, { recursive: true });

    await writeFile(join(uploadDir, filename), imageBuffer, {
      flag: 'w',
    });

    return `/imgs/avatars/${filename}`;
  }
}
