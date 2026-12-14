import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';

import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';

import { CreateCommentDto } from './dto/create-comment.dto.js';
import { UpdateCommentDto } from './dto/update-comment.dto.js';
import { FeedQueryDto } from './dto/feed-query.dto.js';

import { visiblePostsWhere } from './post-access.js';
import { visibleCommentsWhere } from './comment-access.js';
import { commentSelect } from './comment.select.js';

import {
  encodePostCursor,
  decodePostCursor,
} from './post-cursor.js';

@Injectable()
export class CommentsService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  private async transaction<T>(
    operation: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    try {
      return await this.prisma.$transaction(operation, {
        isolationLevel:
          Prisma.TransactionIsolationLevel.Serializable,
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2034'
      ) {
        throw new ConflictException(
          'Concurrent modification. Please retry.',
        );
      }

      throw error;
    }
  }

  private async requirePost(
    tx: Prisma.TransactionClient,
    userId: string,
    postId: string,
  ) {
    const post = await tx.post.findFirst({
      where: {
        AND: [
          { id: postId },
          visiblePostsWhere(userId),
        ],
      },
      select: { id: true },
    });

    if (!post) {
      throw new NotFoundException('Post not found');
    }
  }

  async list(
    userId: string,
    postId: string,
    query: FeedQueryDto,
    parentId?: string,
  ) {
    return this.transaction(async tx => {
      await this.requirePost(tx, userId, postId);

      if (parentId) {
        const parent = await tx.postComment.findFirst({
          where: {
            AND: [
              { id: parentId, postId, parentId: null },
              visibleCommentsWhere(userId),
            ],
          },
          select: { id: true },
        });

        if (!parent) {
          throw new NotFoundException('Comment not found');
        }
      }

      const limit = query.limit ?? 20;

      const conditions: Prisma.PostCommentWhereInput[] = [
        visibleCommentsWhere(userId),
        {
          postId,
          parentId: parentId ?? null,
        },
      ];

      if (query.cursor) {
        const cursor = decodePostCursor(query.cursor);

        conditions.push({
          OR: [
            {
              createdAt: { lt: cursor.createdAt },
            },
            {
              createdAt: cursor.createdAt,
              id: { lt: cursor.id },
            },
          ],
        });
      }

      const rows = await tx.postComment.findMany({
        where: { AND: conditions },
        orderBy: [
          { createdAt: 'desc' },
          { id: 'desc' },
        ],
        take: limit + 1,
        select: commentSelect,
      });

      const hasMore = rows.length > limit;
      const items = rows.slice(0, limit);

      return {
        items,
        hasMore,
        nextCursor: hasMore
          ? encodePostCursor(items[items.length - 1])
          : null,
      };
    });
  }

  async create(
    userId: string,
    postId: string,
    dto: CreateCommentDto,
  ) {
    const content = dto.content.trim();

    if (!content) {
      throw new BadRequestException(
        'Comment cannot be empty',
      );
    }

    return this.transaction(async tx => {
      await this.requirePost(tx, userId, postId);

      if (dto.parentId) {
        const parent = await tx.postComment.findFirst({
          where: {
            AND: [
              { id: dto.parentId, postId },
              visibleCommentsWhere(userId),
            ],
          },
          select: {
            id: true,
            parentId: true,
          },
        });

        if (!parent) {
          throw new NotFoundException('Comment not found');
        }

        if (parent.parentId !== null) {
          throw new BadRequestException(
            'Nested replies are not supported',
          );
        }
      }

      return tx.postComment.create({
        data: {
          postId,
          authorId: userId,
          parentId: dto.parentId ?? null,
          content,
        },
        select: commentSelect,
      });
    });
  }

  async update(
    userId: string,
    commentId: string,
    dto: UpdateCommentDto,
  ) {
    const content = dto.content.trim();

    if (!content) {
      throw new BadRequestException(
        'Comment cannot be empty',
      );
    }

    return this.transaction(async tx => {
      const result = await tx.postComment.updateMany({
        where: {
          AND: [
            {
              id: commentId,
              authorId: userId,
            },
            visibleCommentsWhere(userId),
          ],
        },
        data: {
          content,
          editedAt: new Date(),
        },
      });

      if (result.count !== 1) {
        throw new NotFoundException('Comment not found');
      }

      return tx.postComment.findUniqueOrThrow({
        where: { id: commentId },
        select: commentSelect,
      });
    });
  }

  async remove(
    userId: string,
    commentId: string,
  ) {
    const result = await this.prisma.postComment.updateMany({
      where: {
        id: commentId,
        authorId: userId,
        deletedAt: null,
      },
      data: {
        deletedAt: new Date(),
      },
    });

    if (result.count !== 1) {
      throw new NotFoundException('Comment not found');
    }

    return { success: true };
  }
}
