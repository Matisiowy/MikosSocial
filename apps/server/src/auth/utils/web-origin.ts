import { ForbiddenException } from '@nestjs/common';
import type { Request } from 'express';

export function requireWebOrigin(req: Request): void {
  const origins = (process.env.WEB_AUTH_ORIGINS ?? '')
    .split(',')
    .map(value => value.trim())
    .filter(Boolean);

  const origin = req.headers.origin;

  if (
    typeof origin !== 'string' ||
    !origins.includes(origin)
  ) {
    throw new ForbiddenException('Invalid request origin');
  }
}
