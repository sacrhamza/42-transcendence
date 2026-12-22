import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { AuthRequest } from '../common/types/auth-request.type.js';
import { SecretsService } from '../Secrets/secrets.service.js';
import { I18nService, I18nContext } from 'nestjs-i18n';

@Injectable()
export class AuthenticationGuard implements CanActivate {
  constructor(
    private readonly jwtservice: JwtService,
    private readonly secretservice: SecretsService,
    private readonly i18n: I18nService,
  ) {}
  async canActivate(context: ExecutionContext) {
    const req: AuthRequest = context.switchToHttp().getRequest<AuthRequest>();
    const token = req.cookies?.access_token;
    if (!token)
      throw new UnauthorizedException(
        this.i18n.t('auth.MISSING_ACCESS_TOKEN', {
          lang: I18nContext.current()?.lang ?? 'en',
        }),
      );
    let pylode: {
      sub: string;
      role: string;
    };
    try {
      pylode = await this.jwtservice.verifyAsync(token, {
        secret: this.secretservice.jwt_access_secret,
      });
    } catch {
      throw new UnauthorizedException(
        this.i18n.t('auth.INVALID_ACCESS_TOKEN', {
          lang: I18nContext.current()?.lang ?? 'en',
        }),
      );
    }
    req.user = {
      id: pylode.sub,
      role: pylode.role,
    };
    return true;
  }
}
