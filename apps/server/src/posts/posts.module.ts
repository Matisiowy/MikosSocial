import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module.js';

import { PostsController } from './posts.controller.js';
import { PostsService } from './posts.service.js';

import { CommentsController } from './comments.controller.js';
import { CommentsService } from './comments.service.js';

@Module({
  imports: [AuthModule],
  controllers: [
    PostsController,
    CommentsController,
  ],
  providers: [
    PostsService,
    CommentsService,
  ],
  exports: [
    PostsService,
    CommentsService,
  ],
})
export class PostsModule {}
