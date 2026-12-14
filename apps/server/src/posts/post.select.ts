import { Prisma } from '@prisma/client';

export const postAuthorSelect = {
  id: true,
  username: true,
  profile: {
    select: {
      displayName: true,
      avatarUrl: true,
    },
  },
} satisfies Prisma.UserSelect;

export function postSelect(viewerId: string) {
  return {
    id: true,
    authorId: true,
    content: true,
    visibility: true,
    createdAt: true,
    updatedAt: true,
    editedAt: true,
    author: {
      select: postAuthorSelect,
    },
    _count: {
      select: {
        comments: {
          where: {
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
          },
        },
        reactions: {
          where: {
            user: {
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
      },
    },
    reactions: {
      where: { userId: viewerId },
      select: { type: true },
      take: 1,
    },
  } satisfies Prisma.PostSelect;
}
