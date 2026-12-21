import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Query,
  HttpStatus,
  Res,
  Req,
  UnauthorizedException,
  UseGuards,
  UseFilters,
  UsePipes,
} from '@nestjs/common';
import type { Response } from 'express';
import { AuthService } from './auth.service.js';
import { RegisterDto } from '../dto/RegisterDto.js';
import { LoginDto } from '../dto/LogingDto.js';
import type { Request } from 'express';
import { AuthGuard } from '@nestjs/passport';
import type { FortyTwoRequest } from '../common/types/auth-fortytow.type.js';
import { ForgotPasswordDto } from '../dto/ForgotPasswordDto.js';
import { ResetPasswordDto } from '../dto/ResetPasswordDto.js';
import { VerifyEmailDto } from '../dto/VerifyEmailDto.js';
import { AuthenticationGuard } from '../guards/authentication.guard.js';
import {
  I18nService,
  I18nContext,
  I18nValidationPipe,
  I18nValidationExceptionFilter,
} from 'nestjs-i18n';

@Controller('api/auth')
@UseFilters(
  new I18nValidationExceptionFilter({
    errorFormatter: (errors) =>
      errors.flatMap((error) => Object.values(error.constraints ?? {})),  // use flatMap() for get string[] not like map() that give us string[][]

    responseBodyFormatter: (_host, exception, message) => ({   // message is what errorFormatter return ! 
      status_code: exception.getStatus(),
      code: 'VALIDATION_ERROR',
      message: (message as string[]).join(', '), // and in this we use Type Assertion
    }),
  }),
)
@UsePipes(
  new I18nValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    stopAtFirstError: true,
    validationError: {
      target: false,
      value: false,
    },
  }),
)
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly i18n: I18nService,
  ) {}

  @Post('register')
  @HttpCode(HttpStatus.ACCEPTED)
  async register(@Body() data: RegisterDto, @Req() req: Request) {
    const origin = req.headers.origin ?? `${req.protocol}://${req.host}`;

    return this.authService.registerNewUser(data, origin);
  }

  @Post('verify-email')
  @HttpCode(HttpStatus.CREATED)
  async verifyEmail(@Body() data: VerifyEmailDto) {
    return this.authService.verifyEmail(data.token);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() data: LoginDto,
    @Res({ passthrough: true }) res: Response, // @Res() is a parameter decorater that give u object of http resqense object
    // for this req so u can add somthing in the headers ...
  ) {
    const { accessToken, refreshToken } = await this.authService.login(data);

    // Access Token: 5 min
    res.cookie('access_token', accessToken, {
      httpOnly: true,
      secure: true,
      sameSite: 'strict',
      maxAge: 5 * 60 * 1000,
      path: '/',
    });

    // Refresh Token: 7 days
    res.cookie('refresh_token', refreshToken, {
      httpOnly: true,
      secure: true,
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: '/api/auth',
    });
    return {
      message: this.i18n.t('auth.LOGIN_SUCCESS', {
        lang: I18nContext.current()?.lang ?? 'en',
      }),
    };
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const all_cookis = req.cookies;
    const target: string | undefined = all_cookis?.['refresh_token'];

    if (target === undefined || typeof target !== 'string')
      throw new UnauthorizedException(
        this.i18n.t('auth.MISSING_REFRESH_TOKEN', {
          lang: I18nContext.current()?.lang ?? 'en',
        }),
      );

    const { accessToken, refreshToken, refreshExpiresAt } =
      await this.authService.refresh(target);

    const remaining_time = refreshExpiresAt.getTime() - new Date().getTime();
    if (remaining_time <= 0)
      throw new UnauthorizedException(
        this.i18n.t('auth.SESSION_EXPIRED', {
          lang: I18nContext.current()?.lang ?? 'en',
        }),
      );

    res.cookie('access_token', accessToken, {
      httpOnly: true,
      secure: true,
      sameSite: 'strict',
      maxAge: 5 * 60 * 1000,
      path: '/',
    });

    res.cookie('refresh_token', refreshToken, {
      httpOnly: true,
      secure: true,
      sameSite: 'strict',
      maxAge: remaining_time,
      path: '/api/auth',
    });
    return {
      message: this.i18n.t('auth.REFRESH_SUCCESS', {
        lang: I18nContext.current()?.lang ?? 'en',
      }),
    };
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const all_cookis = req.cookies;
    const target: string | undefined = all_cookis?.['refresh_token'];
    console.log({
      access_token: !!req.cookies.access_token,
      refresh_token: !!req.cookies.refresh_token,
    });

    if (typeof target === 'string' && target) {
      await this.authService.logout(target);
    }

    // deletion session !
    res.clearCookie('access_token', { path: '/' });
    res.clearCookie('refresh_token', { path: '/api/auth' });
    return {
      message: this.i18n.t('auth.LOGOUT_SUCCESS', {
        lang: I18nContext.current()?.lang ?? 'en',
      }),
    };
  }

  // endpoint for 42

  @Get('42')
  @UseGuards(AuthGuard('42'))
  start42Auth() {
    // Passport handles redirect
  }

  @Get('42/callback')
  @UseGuards(AuthGuard('42'))
  async intraCallback(@Req() req: FortyTwoRequest, @Res() res: Response) {
    const { accessToken, refreshToken } = await this.authService.continueWith42(
      req.user,
    );

    res.cookie('access_token', accessToken, {
      httpOnly: true,
      secure: true,
      sameSite: 'strict',
      maxAge: 5 * 60 * 1000,
      path: '/',
    });
    res.cookie('refresh_token', refreshToken, {
      httpOnly: true,
      secure: true,
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: '/api/auth',
    });

    const frontendUrl = process.env.FRONTEND_URL;
    if (!frontendUrl) {
      throw new Error('FRONTEND_URL is required');
    }

    return res.redirect(303, new URL('/home', frontendUrl).toString());
  }

  // forget password for generate a rest password link

  @Post('forgot-password')
  async forgotpassword(@Body() dto: ForgotPasswordDto, @Req() req: Request) {
    const origin = req.headers.origin ?? `${req.protocol}://${req.host}`;
    await this.authService.forgotPassword(dto.email, origin);

    return {
      message: this.i18n.t('auth.RESET_LINK_SENT', {
        lang: I18nContext.current()?.lang ?? 'en',
      }),
    };
  }
  @Post('reset-password')
  async resetPassword(@Body() dto: ResetPasswordDto) {
    await this.authService.resetPassword(dto.token, dto.newPassword);

    return {
      message: this.i18n.t('auth.PASSWORD_RESET_SUCCESS', {
        lang: I18nContext.current()?.lang ?? 'en',
      }),
    };
  }

  // this route for front-end to check if user loged or not !
  @Get('/me')
  @UseGuards(AuthenticationGuard)
  async userloged() {
    // gurd check that
    return {
      message: this.i18n.t('auth.USER_AUTHENTICATED', {
        lang: I18nContext.current()?.lang ?? 'en',
      }),
    };
  }
}
