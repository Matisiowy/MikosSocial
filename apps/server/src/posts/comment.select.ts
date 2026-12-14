import { Prisma } from '@prisma/client';
import { postAuthorSelect } from './post.select.js';

export const commentSelect = {
  id: true,
  postId: true,
  authorId: true,
  parentId: true,
  content: true,
  createdAt: true,
  updatedAt: true,
  editedAt: true,
  author: {
    select: postAuthorSelect,
  },
} satisfies Prisma.PostCommentSelect;
