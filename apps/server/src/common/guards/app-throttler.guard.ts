import { Injectable } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { createHash } from 'node:crypto';

@Injectable()
export class AppThrottlerGuard extends ThrottlerGuard {
  protected generateKey(
    context: ExecutionContext,
    tracker: string,
    throttlerName: string,
  ): string {
    if (context.getType() === 'http') {
      const req = context.switchToHttp().getRequest();

      const match = req.path.match(
        /^\/api\/v1\/auth\/(?:web\/)?(login|register|refresh)\/?$/i,
      );

      if (req.method === 'POST' && match) {
        return createHash('sha256')
          .update(
            `auth:${match[1].toLowerCase()}:${throttlerName}:${tracker}`,
          )
          .digest('hex');
      }
    }

    return super.generateKey(
      context,
      tracker,
      throttlerName,
    );
  }
}
