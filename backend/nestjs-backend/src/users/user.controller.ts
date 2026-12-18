import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Patch,
  Query,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { UsersService } from './user.service.js';
import type { Response } from 'express';
import { AuthenticationGuard } from '../guards/authentication.guard.js';
import type { AuthRequest } from '../common/types/auth-request.type.js';
import { ProfileResponse } from '../common/types/profile-response.type.js';
import { UpdateProfileDto } from '../dto/update-profile.dto.js';
import { ChangePasswordDto } from '../dto/change-password.dto.js';
import { SearchUserDto } from '../dto/serchUser.dto.js';

import { Post, UseInterceptors, UploadedFile } from '@nestjs/common';

import { FileInterceptor } from '@nestjs/platform-express';
import { avatarUploadConfig } from '../common/config/avatar-upload.config.js';
import { ProfileResponseWithRole } from '../common/types/profile-response_with_role.type.js';

@Controller('api/user')
@UsePipes(
  new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    stopAtFirstError: true,
  }),
)
export class UserController {
  constructor(private readonly usersService: UsersService) {}

  @Get('profile/me')
  @UseGuards(AuthenticationGuard)
  async getProfile(@Req() req: AuthRequest): Promise<ProfileResponseWithRole> {
    const userId = req.user?.id;
    if (!userId || !req.user?.role) {
      throw new UnauthorizedException('User not authenticated');
    }

    const user = await this.usersService.findById(BigInt(userId));
    if (!user || user.deleted) {
      throw new NotFoundException('User not found');
    }

    return {
      id: user.id.toString(),
      username: user.normal_users?.username ?? user.ft_users?.username ?? null,
      profileImage: user.profile_image,
      bio: user.bio,
      role: req.user?.role,
    };
  }

  @Get('profile/search')
  @UseGuards(AuthenticationGuard)
  async searchUsers(@Req() req: AuthRequest, @Query() data: SearchUserDto) {
    const userId = req.user?.id;

    if (!userId) throw new UnauthorizedException('User not authenticated');

    return await this.usersService.searchUsers(BigInt(userId), data.username);
  }

  @Get('profile/:id')
  @UseGuards(AuthenticationGuard)
  async getProfileById(@Param('id') id: string): Promise<ProfileResponseWithRole> {
    if (!/^[1-9][0-9]{0,18}$/.test(id)) {
      throw new BadRequestException('Invalid user ID');
    }
    const userId = BigInt(id);
    if (userId > 9223372036854775807n) {
      throw new BadRequestException('Invalid user ID');
    }

    const user = await this.usersService.findById(userId);

    if (!user || user.deleted) {
      throw new NotFoundException('User not found');
    }

    // check if this user 42 or normal user
    let check_role: string;
    if (user.normal_users?.username) {
      check_role = 'normal_user';
    } else {
      check_role = 'fortytow_user';
    }

    return {
      id: user.id.toString(),
      username: user.normal_users?.username ?? user.ft_users?.username ?? null,
      profileImage: user.profile_image,
      bio: user.bio,
      role: check_role,
    };
  }

  // uplode image ...

  @Post('profile/me/avatar')
  @UseGuards(AuthenticationGuard)
  @UseInterceptors(FileInterceptor('file', avatarUploadConfig))
  async uploadAvatar(
    @Req() req: AuthRequest,
    @UploadedFile() file: Express.Multer.File,
  ) {
    const userId = req.user?.id;

    if (!userId) {
      throw new UnauthorizedException('User not authenticated');
    }

    if (!file) {
      throw new BadRequestException('Image is required');
    }

    return await this.usersService.uploadOwnAvatar(BigInt(userId), file);
  }

  @Patch('profile/me')
  @UseGuards(AuthenticationGuard)
  async updateProfile(@Req() req: AuthRequest, @Body() data: UpdateProfileDto) {
    const userId = req.user?.id;

    if (!userId) {
      throw new UnauthorizedException('User not authenticated');
    }

    return await this.usersService.updateProfile(BigInt(userId), data);
  }

  // chnage password user-connected
  @Patch('password')
  @UseGuards(AuthenticationGuard)
  async changePassword(
    @Req() req: AuthRequest,
    @Body() data: ChangePasswordDto,
  ) {
    const userId = req.user?.id;

    if (!userId) {
      throw new UnauthorizedException('User not authenticated');
    }

    return this.usersService.changePassword(BigInt(userId), data);
  }

  // delete user ...
  @Delete('profile/me')
  @UseGuards(AuthenticationGuard)
  async deleteAccount(
    @Req() req: AuthRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    const userId = req.user?.id;

    if (!userId) {
      throw new UnauthorizedException('User not authenticated');
    }

    const result = await this.usersService.deleteAccount(BigInt(userId));

    res.clearCookie('access_token', {
      path: '/',
    });

    res.clearCookie('refresh_token', {
      path: '/api/auth',
    });

    return result;
  }
}
