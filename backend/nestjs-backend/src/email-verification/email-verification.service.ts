import {
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { RedisService } from '../redis/redis.service.js';
import { MailService } from '../mail/mail.service.js';
import { RegisterDto } from '../dto/RegisterDto.js';

import { randomBytes, createHash } from 'node:crypto';
import * as bcrypt from 'bcrypt';
import { CreateUserDataDto } from '../dto/CreateUserDataDto.js';
import { UsersService } from '../users/user.service.js';
import { I18nService, I18nContext } from 'nestjs-i18n';

@Injectable()
export class EmailVerificationService {
  private readonly logger = new Logger(EmailVerificationService.name);
  constructor(
    private readonly redisService: RedisService,
    private readonly mailService: MailService,
    private readonly userservice: UsersService,
    private readonly i18n: I18nService,
  ) {}

  async createPendingRegistration(
    data: RegisterDto,
    baseUrl: string,
  ): Promise<void> {
    // Generate random verification token
    const token = randomBytes(32).toString('hex');

    // Hash verification token
    const tokenHash = createHash('sha256').update(token).digest('hex');

    // Hash password
    const passwordHash = await bcrypt.hash(data.password, 12);

    // Prepare temporary registration data
    const pendingUser = {
      username: data.username,
      email: data.email,
      passwordHash,
    };
    try {
      // Store in Redis for 15 minutes
      await this.redisService.set(
        `registration:${tokenHash}`,
        JSON.stringify(pendingUser),
        900,
      );
    } catch (err) {
      this.logger.error('Failed to store pending registration', err);
      throw new ServiceUnavailableException(
        this.i18n.t('auth.REGISTRATION_SERVICE_UNAVAILABLE', {
          lang: I18nContext.current()?.lang ?? 'en',
        }),
      );
    }

    // Send verification email
    await this.mailService.sendEmailVerefecation(
      data.email,
      data.username,
      token,
      baseUrl,
    );
  }

  async verifyEmail(token: string) {
    if (!token) {
      throw new BadRequestException(
        this.i18n.t('auth.VERIFICATION_TOKEN_REQUIRED', {
          lang: I18nContext.current()?.lang ?? 'en',
        }),
      );
    }
    const tokenHash = createHash('sha256').update(token).digest('hex');
    let pendingData: string | null;
    try {
      pendingData = await this.redisService.getDel(`registration:${tokenHash}`);
    } catch (error) {
      this.logger.error('Failed to retrieve pending registration', error);

      throw new ServiceUnavailableException(
        this.i18n.t('auth.REGISTRATION_SERVICE_UNAVAILABLE', {
          lang: I18nContext.current()?.lang ?? 'en',
        }),
      );
    }

    if (!pendingData)
      throw new BadRequestException(
        this.i18n.t('auth.INVALID_VERIFICATION_TOKEN', {
          lang: I18nContext.current()?.lang ?? 'en',
        }),
      );

    const user: CreateUserDataDto = JSON.parse(pendingData);
    const result = await this.userservice.createUser(user);

    // welcome email ...
    await this.mailService.sendWelcomeEmail(result.email, result.username);

    return {
      message: result.message,
      userId: result.userId,
    };
  }

  async createPendingForgotPassword(
    email: string,
    username: string,
    baseUrl: string,
  ): Promise<void> {
    const token = randomBytes(32).toString('hex');
    const tokenHash = createHash('sha256').update(token).digest('hex');

    // save this token in redis for 15 min ...
    try {
      await this.redisService.set(`forgot-password:${tokenHash}`, email, 900);
    } catch (err) {
      this.logger.error('Failed to store forgot password token', err);
      throw new ServiceUnavailableException(
        this.i18n.t('auth.PASSWORD_RESET_SERVICE_UNAVAILABLE', {
          lang: I18nContext.current()?.lang ?? 'en',
        }),
      );
    }

    // send email for reset password ...
    await this.mailService.sendForgotPasswordEmail(
      email,
      username,
      token,
      baseUrl,
    );
  }

  async verifyForgotPasswordToken(token: string): Promise<string> {
    if (!token) {
      throw new BadRequestException(
        this.i18n.t('auth.RESET_TOKEN_REQUIRED', {
          lang: I18nContext.current()?.lang ?? 'en',
        }),
      );
    }
    const tokenHash = createHash('sha256').update(token).digest('hex');
    let email: string | null;
    try {
      email = await this.redisService.getDel(`forgot-password:${tokenHash}`);
    } catch (error) {
      this.logger.error('Failed to retrieve password reset token', error);

      throw new ServiceUnavailableException(
        this.i18n.t('auth.PASSWORD_RESET_SERVICE_UNAVAILABLE', {
          lang: I18nContext.current()?.lang ?? 'en',
        }),
      );
    }

    if (!email) {
      throw new BadRequestException(
        this.i18n.t('auth.INVALID_RESET_TOKEN', {
          lang: I18nContext.current()?.lang ?? 'en',
        }),
      );
    }
    return email;
  }
}
