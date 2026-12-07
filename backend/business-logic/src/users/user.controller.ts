import {
  Controller,
  Get,
  NotFoundException,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { UsersService } from './user.service.js';
// import type { Request } from 'express';
import { AuthenticationGuard } from '../guards/authentication.guard.js';
import type { AuthRequest } from '../common/types/auth-request.type.js';
import { ProfileResponse } from '../common/types/profile-response.type.js';

@Controller('api/user')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  // @Get('profile/me')
  // @UseGuards(AuthenticationGuard)
  // async getProfile(@Req() req: AuthRequest): Promise<ProfileResponse> {
  //   const userId = req.user?.id;
  //   if (!userId) {
  //     throw new UnauthorizedException('User not authenticated');
  //   }

  //   const user = await this.usersService.findById(BigInt(userId));
  //   if (!user || user.deleted) {
  //     throw new NotFoundException('User not found');
  //   }

  //   return {
  //     id: user.id.toString(),
  //     username: user.normal_users?.username ?? user.ft_users?.username ?? null,
  //     profileImage: user.profile_image,
  //     bio: user.bio,
  //   };
  // }

  // @Get('profile/:id')
  // @UseGuards(AuthenticationGuard)
  // async getProfileById() {}
}
