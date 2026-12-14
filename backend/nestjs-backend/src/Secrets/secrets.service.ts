import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { readFileSync } from 'node:fs';

@Injectable()
export class SecretsService {
  jwt_access_secret: string;
  jwt_refresh_secret: string;
  intra_uid: string;
  intra_secret: string;
  constructor(private readonly config: ConfigService) {
    this.jwt_access_secret = this.getSecret('jwt_access_secret');
    this.jwt_refresh_secret = this.getSecret('jwt_refresh_secret');
    this.intra_uid = this.getSecret('intra_uid');
    this.intra_secret = this.getSecret('intra_secret');
  }

  // private static secrets: Record<string, string> = {};

  // // mehode for store all secrets ...
  // static setSecrets(data: Record<string, string>): void {
  //   SecretsService.secrets = { ...data };
  // }

  // ...  in progreess !
  getEnv(name: string): string {
    return this.config.getOrThrow<string>(name);
  }

  getSecret(name: string): string {
    return readFileSync(`/run/secrets/${name}`, 'utf8').trim();
  }
}
