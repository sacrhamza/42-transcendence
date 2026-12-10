import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '../generated/prisma/client.js';
import { PrismaPg } from '@prisma/adapter-pg';
import { SecretsService } from '../Secrets/secrets.service.js';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  constructor(secretsService: SecretsService) {
    const url = new URL('postgresql://postgresql');
    url.username = secretsService.getSecret('suf_user');
    url.password = secretsService.getSecret('suf_password');
    url.port = secretsService.getEnv('POSTGRES_PORT');
    url.pathname = `/${secretsService.getEnv('POSTGRES_DB')}`;

    const adapter = new PrismaPg({
      connectionString: url.toString(),
    });
    super({ adapter });
  }

  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
