import type { Prisma } from '@prisma/client';

export const accountSelect = {
  id: true,
  username: true,
  email: true,
  role: true,
  status: true,
  emailVerifiedAt: true,
  createdAt: true,
  profile: {
    select: {
      displayName: true,
      bio: true,
      avatarUrl: true,
      coverUrl: true,
      location: true,
      website: true,
      visibility: true,
      friendsVisibility: true,
    },
  },
} satisfies Prisma.UserSelect;
