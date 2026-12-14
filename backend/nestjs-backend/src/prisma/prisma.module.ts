import { Module } from '@nestjs/common';
import { PrismaService } from './prisma.service.js';
import { SecretsModule } from '../Secrets/secrets.module.js';

@Module({
  imports: [SecretsModule],
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
