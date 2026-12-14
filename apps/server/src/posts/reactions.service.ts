import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';

import { Prisma, ReactionType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { visiblePostsWhere } from './post-access.js';

@Injectable()
export class ReactionsService {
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
        ['P2034', 'P2002'].includes(error.code)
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

  async set(
    userId: string,
    postId: string,
    type: ReactionType,
  ) {
    return this.transaction(async tx => {
      await this.requirePost(tx, userId, postId);

      return tx.postReaction.upsert({
        where: {
          postId_userId: {
            postId,
            userId,
          },
        },
        create: {
          postId,
          userId,
          type,
        },
        update: {
          type,
        },
        select: {
          postId: true,
          type: true,
          updatedAt: true,
        },
      });
    });
  }

  async remove(
    userId: string,
    postId: string,
  ) {
    return this.transaction(async tx => {
      await this.requirePost(tx, userId, postId);

      await tx.postReaction.deleteMany({
        where: {
          postId,
          userId,
        },
      });

      return { success: true };
    });
  }
}
