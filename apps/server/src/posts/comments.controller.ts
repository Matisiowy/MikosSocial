import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  Req,
  UseGuards,
  ParseUUIDPipe,
  Header,
  HttpCode,
} from '@nestjs/common';

import { Throttle } from '@nestjs/throttler';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import type { AuthRequest } from '../common/auth-request.js';

import { CommentsService } from './comments.service.js';

import { CreateCommentDto } from './dto/create-comment.dto.js';
import { UpdateCommentDto } from './dto/update-comment.dto.js';
import { FeedQueryDto } from './dto/feed-query.dto.js';

@Controller()
@UseGuards(JwtAuthGuard)
export class CommentsController {
  constructor(
    private readonly comments: CommentsService,
  ) {}

  @Get('posts/:postId/comments')
  @Header('Cache-Control', 'no-store')
  list(
    @Req() req: AuthRequest,
    @Param('postId', new ParseUUIDPipe({ version: '4' }))
    postId: string,
    @Query() query: FeedQueryDto,
  ) {
    return this.comments.list(
      req.user.userId,
      postId,
      query,
    );
  }

  @Get('posts/:postId/comments/:commentId/replies')
  @Header('Cache-Control', 'no-store')
  replies(
    @Req() req: AuthRequest,
    @Param('postId', new ParseUUIDPipe({ version: '4' }))
    postId: string,
    @Param('commentId', new ParseUUIDPipe({ version: '4' }))
    commentId: string,
    @Query() query: FeedQueryDto,
  ) {
    return this.comments.list(
      req.user.userId,
      postId,
      query,
      commentId,
    );
  }

  @Post('posts/:postId/comments')
  @Header('Cache-Control', 'no-store')
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  create(
    @Req() req: AuthRequest,
    @Param('postId', new ParseUUIDPipe({ version: '4' }))
    postId: string,
    @Body() dto: CreateCommentDto,
  ) {
    return this.comments.create(
      req.user.userId,
      postId,
      dto,
    );
  }

  @Patch('comments/:id')
  @Header('Cache-Control', 'no-store')
  update(
    @Req() req: AuthRequest,
    @Param('id', new ParseUUIDPipe({ version: '4' }))
    id: string,
    @Body() dto: UpdateCommentDto,
  ) {
    return this.comments.update(
      req.user.userId,
      id,
      dto,
    );
  }

  @Delete('comments/:id')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  remove(
    @Req() req: AuthRequest,
    @Param('id', new ParseUUIDPipe({ version: '4' }))
    id: string,
  ) {
    return this.comments.remove(req.user.userId, id);
  }
}
