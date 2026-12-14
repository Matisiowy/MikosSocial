import {
  Body,
  Controller,
  Get,
  Patch,
  Param,
  Req,
  UseGuards,
  Header,
} from '@nestjs/common';

import { ProfilesService } from './profiles.service.js';
import { UpdateProfileDto } from './dto/update-profile.dto.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import type { AuthRequest } from '../common/auth-request.js';

@Controller('profiles')
@UseGuards(JwtAuthGuard)
export class ProfilesController {
  constructor(
    private readonly profiles: ProfilesService,
  ) {}

  @Patch('me')
  @Header('Cache-Control', 'no-store')
  updateMe(
    @Req() req: AuthRequest,
    @Body() dto: UpdateProfileDto,
  ) {
    return this.profiles.updateMe(
      req.user.userId,
      dto,
    );
  }

  @Get(':username')
  @Header('Cache-Control', 'no-store')
  getProfile(
    @Req() req: AuthRequest,
    @Param('username') username: string,
  ) {
    return this.profiles.getByUsername(
      req.user.userId,
      username,
    );
  }
}
