import { Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module.js';
import { ConfigModule } from '@nestjs/config';
import { UserModule } from './users/user.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { RedisModule } from './redis/redis.module.js';
import { ChatModule } from './chat/chat.module.js';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { HealthModule } from './health/health.module.js';
import { I18nModule, CookieResolver } from 'nestjs-i18n';
import { join } from 'node:path';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    EventEmitterModule.forRoot(),
    I18nModule.forRoot({
      fallbackLanguage: 'en',
      loaderOptions: {
        path: join(process.cwd(), 'dist/i18n'),
        watch: true,
      },
      resolvers: [new CookieResolver(['lang'])],
    }),
    AuthModule,
    UserModule,
    PrismaModule,
    RedisModule,
    ChatModule,
    HealthModule,
  ],
  controllers: [],
  providers: [],
})
export class AppModule {}
