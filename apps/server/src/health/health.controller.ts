import {
  Controller,
  Get,
  ServiceUnavailableException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { RedisService } from '../redis/redis.service.js';

@Controller('health')
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  @Get()
  async check() {
    const [database, cache] = await Promise.allSettled([
      this.prisma.$queryRaw`SELECT 1`,
      this.redis.client.ping(),
    ]);

    const healthy =
      database.status === 'fulfilled' &&
      cache.status === 'fulfilled' &&
      cache.value === 'PONG';

    const result = {
      status: healthy ? 'ok' : 'error',
      service: 'MikosSocial',
      timestamp: new Date().toISOString(),
      dependencies: {
        database: database.status === 'fulfilled' ? 'up' : 'down',
        redis:
          cache.status === 'fulfilled' && cache.value === 'PONG'
            ? 'up'
            : 'down',
      },
    };

    if (!healthy) {
      throw new ServiceUnavailableException(result);
    }

    return result;
  }
}
