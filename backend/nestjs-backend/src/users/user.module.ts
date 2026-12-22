import { Module } from '@nestjs/common';
import { UsersService } from './user.service.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { RedisModule } from '../redis/redis.module.js';
import { MailModule } from '../mail/mail.module.js';
import { UserController } from './user.controller.js';
import { AuthenticationGuard } from '../guards/authentication.guard.js';
import { JwtModule } from '@nestjs/jwt';
import { SecretsModule } from '../Secrets/secrets.module.js';
import { MulterModule } from '@nestjs/platform-express';
import { I18nService } from 'nestjs-i18n';
import { avatarUploadConfig } from '../common/config/avatar-upload.config.js';

@Module({
  imports: [
    PrismaModule,
    RedisModule,
    MailModule,
    JwtModule.register({}),
    SecretsModule,
    MulterModule.registerAsync({
      inject: [I18nService],
      useFactory: avatarUploadConfig,
    }),
  ],
  providers: [UsersService, AuthenticationGuard],
  exports: [UsersService],
  controllers: [UserController],
})
export class UserModule {}
