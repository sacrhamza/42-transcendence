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
  ValidationPipe,
  UsePipes,
} from '@nestjs/common';
import type { Response } from 'express';
import { AuthService } from './auth.service.js';
import { RegisterDto } from '../dto/RegisterDto.js';
import { LoginDto } from '../dto/LogingDto.js';
import type { Request } from 'express';
import { AuthGuard } from '@nestjs/passport';
import type { FortyTwoRequest } from '../common/types/auth-fortytow.type.js';
import { forgotPasswordDto } from '../dto/ForgotPasswordDto.js';
import { ResetPasswordDto } from '../dto/ResetPasswordDto.js';
import { VerifyEmailDto } from '../dto/VerifyEmailDto.js';

@Controller('api/auth')
@UsePipes(
  new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    stopAtFirstError: true,
  }),
)
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @HttpCode(HttpStatus.ACCEPTED)
  async register(@Body() data: RegisterDto, @Req() req: Request) {
    return this.authService.registerNewUser(data, req.host);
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
      message: 'Login successful',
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
      throw new UnauthorizedException('Missing refresh token');

    const { accessToken, refreshToken, refreshExpiresAt } =
      await this.authService.refresh(target);

    const remaining_time = refreshExpiresAt.getTime() - new Date().getTime();
    if (remaining_time <= 0) throw new UnauthorizedException('Session expired');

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
      message: 'Tokens is refreshed successful',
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
      message: 'Logout successful',
    };
  }

  // just test for authorisation ...
  // @Get('user')
  // @UseGuards(AuthenticationGuard)
  // someprotectedroute1() {
  //   return {
  //     msg: 'hello from protected route guards it work perfectly',
  //   };
  // }
  // just for testing if req hold the userid !
  // @Get('users')
  // @UseGuards(AuthenticationGuard)
  // someprotectedroute2(@Req() req: AuthRequest) {
  //   return {
  //     userId: req.user,
  //     msg: 'Protected route works',
  //   };
  // }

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
    return res.redirect(303, 'http://localhost:3001/feed');
  }

  // forget password for generate a rest password link

  @Post('forgot-password')
  async forgotpassword(@Body() dto: forgotPasswordDto, @Req() req: Request) {
    await this.authService.forgotPassword(dto.email, req.host);

    return {
      message:
        'A reset link has been sent to your email if it exists in our system',
    };
  }
  @Post('reset-password')
  async resetPassword(@Body() dto: ResetPasswordDto) {
    await this.authService.resetPassword(dto.token, dto.newPassword);

    return {
      message: 'Password has been reset successfully',
    };
  }
}
