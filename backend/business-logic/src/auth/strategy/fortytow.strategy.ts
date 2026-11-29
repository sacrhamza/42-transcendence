import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
// import { Strategy } from 'passport-42';
import { SecretsService } from '../../Secrets/secrets.service.js';

import { createRequire } from 'node:module';

// Create a CommonJS require function
const require = createRequire(import.meta.url);

// Load passport-42 using CommonJS
const Strategy = require('passport-42').Strategy;
// we use the provider of passport-42 that we install via npm ...

// interface for 42 profile
interface FortyTwoProfile {
  id: string | number;
  username: string;
  emails?: {
    value: string;
  }[];
  _json?: {
    image?: {
      link?: string | null;
    };
  };
}

@Injectable()
export class fortytowstrategy extends PassportStrategy(Strategy, '42') {
  constructor(private readonly secretservice: SecretsService) {
    super({
      clientID: secretservice.getSecret('INTRA_UID'),
      clientSecret: secretservice.getSecret('INTRA_SECRET'),
      callbackURL: secretservice.getSecret('INTRA_CALLBACK'),
      scope: ['public'],
    });
  }

  async validate(
    _accessToken: string,
    _refreshToken: string,
    profile: FortyTwoProfile,
  ) {
    return {
      intraId: BigInt(profile.id),
      username: profile.username,
      email: profile.emails?.[0]?.value ?? null,
      profileImage: profile._json?.image?.link ?? null,
    };
  }
}
