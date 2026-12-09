import {
  BadRequestException,
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  Patch,
  Req,
  UnauthorizedException,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { UsersService } from './user.service.js';
// import type { Request } from 'express';
import { AuthenticationGuard } from '../guards/authentication.guard.js';
import type { AuthRequest } from '../common/types/auth-request.type.js';
import { ProfileResponse } from '../common/types/profile-response.type.js';
import { UpdateProfileDto } from '../dto/update-profile.dto.js';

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
  async getProfile(@Req() req: AuthRequest): Promise<ProfileResponse> {
    const userId = req.user?.id;
    if (!userId) {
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
    };
  }

  @Get('profile/:id')
  @UseGuards(AuthenticationGuard)
  async getProfileById(@Param('id') id: string): Promise<ProfileResponse> {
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
    return {
      id: user.id.toString(),
      username: user.normal_users?.username ?? user.ft_users?.username ?? null,
      profileImage: user.profile_image,
      bio: user.bio,
    };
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
}
