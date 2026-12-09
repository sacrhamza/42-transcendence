import { Module } from '@nestjs/common';
import { RedisService } from './redis.service.js';
import { SecretsModule } from '../Secrets/secrets.module.js';

@Module({
  imports: [SecretsModule],
  providers: [RedisService],
  exports: [RedisService],
})
export class RedisModule {}
