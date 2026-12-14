import {
  Controller,
  Put,
  Delete,
  Body,
  Param,
  Req,
  UseGuards,
  ParseUUIDPipe,
  Header,
  HttpCode,
} from '@nestjs/common';

import { Throttle } from '@nestjs/throttler';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import type { AuthRequest } from '../common/auth-request.js';

import { ReactionsService } from './reactions.service.js';
import { SetReactionDto } from './dto/set-reaction.dto.js';

@Controller('posts/:postId/reaction')
@UseGuards(JwtAuthGuard)
export class ReactionsController {
  constructor(
    private readonly reactions: ReactionsService,
  ) {}

  @Put()
  @Header('Cache-Control', 'no-store')
  @Throttle({ default: { limit: 60, ttl: 60000 } })
  set(
    @Req() req: AuthRequest,
    @Param('postId', new ParseUUIDPipe({ version: '4' }))
    postId: string,
    @Body() dto: SetReactionDto,
  ) {
    return this.reactions.set(
      req.user.userId,
      postId,
      dto.type,
    );
  }

  @Delete()
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  remove(
    @Req() req: AuthRequest,
    @Param('postId', new ParseUUIDPipe({ version: '4' }))
    postId: string,
  ) {
    return this.reactions.remove(
      req.user.userId,
      postId,
    );
  }
}
