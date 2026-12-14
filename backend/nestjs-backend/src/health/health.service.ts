import { Injectable, ServiceUnavailableException } from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';
import { RedisService } from '../redis/redis.service.js';

@Injectable()
export class HealthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  async check() {
    // do a ping to check if database and redis is ready ...
    const [postgres, redis] = await Promise.allSettled([
      this.prisma.$queryRaw`SELECT 1`,
      this.redis.ping(),
    ]);

    const isPostgressUp = postgres.status === 'fulfilled';
    const isRedisUp = redis.status === 'fulfilled';

    const isHealthy = isPostgressUp && isRedisUp;

    const response = {
      status: isHealthy ? 'healthy' : 'unhealthy',
      services: {
        nestjs: 'up',
        postgresql: isPostgressUp ? 'up' : 'down',
        redis: isRedisUp ? 'up' : 'down',
      },
    };

    if (!isHealthy) throw new ServiceUnavailableException(response);
    return response;
  }
}
