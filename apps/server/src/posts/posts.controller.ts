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

import { PostsService } from './posts.service.js';

import { CreatePostDto } from './dto/create-post.dto.js';
import { UpdatePostDto } from './dto/update-post.dto.js';
import { FeedQueryDto } from './dto/feed-query.dto.js';

@Controller('posts')
@UseGuards(JwtAuthGuard)
export class PostsController {
  constructor(
    private readonly posts: PostsService,
  ) {}

  @Get('feed')
  @Header('Cache-Control', 'no-store')
  feed(
    @Req() req: AuthRequest,
    @Query() query: FeedQueryDto,
  ) {
    return this.posts.feed(req.user.userId, query);
  }

  @Post()
  @Header('Cache-Control', 'no-store')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  create(
    @Req() req: AuthRequest,
    @Body() dto: CreatePostDto,
  ) {
    return this.posts.create(req.user.userId, dto);
  }

  @Get(':id')
  @Header('Cache-Control', 'no-store')
  findOne(
    @Req() req: AuthRequest,
    @Param('id', new ParseUUIDPipe({ version: '4' }))
    id: string,
  ) {
    return this.posts.findOne(req.user.userId, id);
  }

  @Patch(':id')
  @Header('Cache-Control', 'no-store')
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  update(
    @Req() req: AuthRequest,
    @Param('id', new ParseUUIDPipe({ version: '4' }))
    id: string,
    @Body() dto: UpdatePostDto,
  ) {
    return this.posts.update(req.user.userId, id, dto);
  }

  @Delete(':id')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  remove(
    @Req() req: AuthRequest,
    @Param('id', new ParseUUIDPipe({ version: '4' }))
    id: string,
  ) {
    return this.posts.remove(req.user.userId, id);
  }
}
