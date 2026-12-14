import { BadRequestException } from '@nestjs/common';

interface PostCursor {
  id: string;
  createdAt: Date;
}

export function encodePostCursor(
  post: PostCursor,
): string {
  return Buffer.from(
    JSON.stringify({
      id: post.id,
      createdAt: post.createdAt.toISOString(),
    }),
  ).toString('base64url');
}

export function decodePostCursor(
  cursor: string,
): PostCursor {
  try {
    const data = JSON.parse(
      Buffer.from(cursor, 'base64url').toString('utf8'),
    );

    if (
      typeof data.id !== 'string' ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(data.id) ||
      typeof data.createdAt !== 'string'
    ) {
      throw new Error('Invalid cursor');
    }

    const createdAt = new Date(data.createdAt);

    if (!Number.isFinite(createdAt.getTime())) {
      throw new Error('Invalid date');
    }

    return {
      id: data.id,
      createdAt,
    };
  } catch {
    throw new BadRequestException('Invalid feed cursor');
  }
}
