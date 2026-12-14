import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module.js';

import { PostsController } from './posts.controller.js';
import { PostsService } from './posts.service.js';

import { CommentsController } from './comments.controller.js';
import { CommentsService } from './comments.service.js';

import { ReactionsController } from './reactions.controller.js';
import { ReactionsService } from './reactions.service.js';

@Module({
  imports: [AuthModule],
  controllers: [
    PostsController,
    CommentsController,
    ReactionsController,
  ],
  providers: [
    PostsService,
    CommentsService,
    ReactionsService,
  ],
  exports: [
    PostsService,
    CommentsService,
    ReactionsService,
  ],
})
export class PostsModule {}
