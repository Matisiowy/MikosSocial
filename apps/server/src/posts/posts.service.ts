import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';

import { Prisma, Visibility } from '@prisma/client';

import { PrismaService } from '../prisma/prisma.service.js';

import { CreatePostDto } from './dto/create-post.dto.js';
import { UpdatePostDto } from './dto/update-post.dto.js';
import { FeedQueryDto } from './dto/feed-query.dto.js';

import { postSelect } from './post.select.js';
import { visiblePostsWhere } from './post-access.js';

import {
  encodePostCursor,
  decodePostCursor,
} from './post-cursor.js';

@Injectable()
export class PostsService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  async create(
    userId: string,
    dto: CreatePostDto,
  ) {
    const content = dto.content.trim();

    if (!content) {
      throw new BadRequestException('Post cannot be empty');
    }

    return this.prisma.post.create({
      data: {
        authorId: userId,
        content,
        visibility: dto.visibility ?? Visibility.PUBLIC,
      },
      select: postSelect(userId),
    });
  }

  async feed(
    userId: string,
    query: FeedQueryDto,
  ) {
    const limit = query.limit ?? 20;

    const conditions: Prisma.PostWhereInput[] = [
      visiblePostsWhere(userId),
    ];

    if (query.cursor) {
      const cursor = decodePostCursor(query.cursor);

      conditions.push({
        OR: [
          {
            createdAt: {
              lt: cursor.createdAt,
            },
          },
          {
            createdAt: cursor.createdAt,
            id: {
              lt: cursor.id,
            },
          },
        ],
      });
    }

    const posts = await this.prisma.post.findMany({
      where: {
        AND: conditions,
      },
      orderBy: [
        { createdAt: 'desc' },
        { id: 'desc' },
      ],
      take: limit + 1,
      select: postSelect(userId),
    });

    const hasMore = posts.length > limit;

    const items = posts.slice(0, limit);

    return {
      items,
      hasMore,
      nextCursor:
        hasMore && items.length
          ? encodePostCursor(items[items.length - 1])
          : null,
    };
  }

  async findOne(
    userId: string,
    postId: string,
  ) {
    const post = await this.prisma.post.findFirst({
      where: {
        AND: [
          { id: postId },
          visiblePostsWhere(userId),
        ],
      },
      select: postSelect(userId),
    });

    if (!post) {
      throw new NotFoundException('Post not found');
    }

    return post;
  }

  async update(
    userId: string,
    postId: string,
    dto: UpdatePostDto,
  ) {
    if (
      dto.content === undefined &&
      dto.visibility === undefined
    ) {
      throw new BadRequestException('No changes provided');
    }

    const data: Prisma.PostUpdateManyMutationInput = {
      editedAt: new Date(),
    };

    if (dto.content !== undefined) {
      const content = dto.content.trim();

      if (!content) {
        throw new BadRequestException('Post cannot be empty');
      }

      data.content = content;
    }

    if (dto.visibility !== undefined) {
      data.visibility = dto.visibility;
    }

    return this.prisma.$transaction(async tx => {
      const result = await tx.post.updateMany({
        where: {
          id: postId,
          authorId: userId,
          deletedAt: null,
        },
        data,
      });

      if (result.count !== 1) {
        throw new NotFoundException('Post not found');
      }

      return tx.post.findUniqueOrThrow({
        where: { id: postId },
        select: postSelect(userId),
      });
    });
  }

  async remove(
    userId: string,
    postId: string,
  ) {
    const result = await this.prisma.post.updateMany({
      where: {
        id: postId,
        authorId: userId,
        deletedAt: null,
      },
      data: {
        deletedAt: new Date(),
      },
    });

    if (result.count !== 1) {
      throw new NotFoundException('Post not found');
    }

    return {
      success: true,
    };
  }
}
