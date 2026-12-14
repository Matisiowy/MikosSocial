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
    reactions: {
      where: { userId: viewerId },
      select: { type: true },
      take: 1,
    },
  } satisfies Prisma.PostSelect;
}
