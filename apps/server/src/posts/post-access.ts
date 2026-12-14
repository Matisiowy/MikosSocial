import { Prisma, Visibility } from '@prisma/client';

export function visiblePostsWhere(
  viewerId: string,
): Prisma.PostWhereInput {
  return {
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

    OR: [
      { authorId: viewerId },
      { visibility: Visibility.PUBLIC },
    ],
  };
}
