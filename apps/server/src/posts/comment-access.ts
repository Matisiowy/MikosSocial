import { Prisma } from '@prisma/client';
import { visiblePostsWhere } from './post-access.js';

export function visibleCommentsWhere(
  viewerId: string,
): Prisma.PostCommentWhereInput {
  return {
    deletedAt: null,

    post: visiblePostsWhere(viewerId),

    author: {
      status: 'ACTIVE',
      blockedUsers: {
        none: { blockedId: viewerId },
      },
      blockedBy: {
        none: { blockerId: viewerId },
      },
    },

    OR: [
      { parentId: null },
      {
        parent: {
          deletedAt: null,
          author: {
            status: 'ACTIVE',
            blockedUsers: {
              none: { blockedId: viewerId },
            },
            blockedBy: {
              none: { blockerId: viewerId },
            },
          },
        },
      },
    ],
  };
}
