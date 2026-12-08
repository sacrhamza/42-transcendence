import { Module } from '@nestjs/common';
import { UsersService } from './user.service.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { RedisModule } from '../redis/redis.module.js';
import { MailModule } from '../mail/mail.module.js';
import { UserController } from './user.controller.js';
import { AuthenticationGuard } from '../guards/authentication.guard.js';
import { JwtModule } from '@nestjs/jwt';
import { SecretsModule } from '../Secrets/secrets.module.js';

@Module({
  imports: [
    PrismaModule,
    RedisModule,
    MailModule,
    JwtModule.register({}),
    SecretsModule,
  ],
  providers: [UsersService, AuthenticationGuard],
  exports: [UsersService],
  controllers: [UserController],
})
export class UserModule {}
