import {
  Injectable,
  UnauthorizedException,
  ServiceUnavailableException,
} from '@nestjs/common';

import { randomBytes, createHash } from 'node:crypto';

import { RedisService } from '../../redis/redis.service.js';
import type { OidcIntent } from './oidc.service.js';

export interface OidcTicket {
  issuer: string;
  subject: string;
  intent: OidcIntent;
  username?: string | null;
  displayName?: string | null;
}

@Injectable()
export class OidcTicketService {
  private readonly ttl = 120;

  constructor(
    private readonly redis: RedisService,
  ) {}

  private key(ticket: string): string {
    const hash = createHash('sha256')
      .update(ticket)
      .digest('hex');

    return `oidc:ticket:${hash}`;
  }

  async issue(identity: OidcTicket): Promise<string> {
    const ticket = randomBytes(32).toString('hex');

    const result = await this.redis.client.set(
      this.key(ticket),
      JSON.stringify(identity),
      'EX',
      this.ttl,
      'NX',
    );

    if (result !== 'OK') {
      throw new ServiceUnavailableException(
        'Unable to issue identity ticket',
      );
    }

    return ticket;
  }

  private async read(ticket: string) {
    if (
      typeof ticket !== 'string' ||
      !/^[a-f0-9]{64}$/.test(ticket)
    ) {
      throw new UnauthorizedException(
        'Invalid identity ticket',
      );
    }

    const key = this.key(ticket);
    const raw = await this.redis.client.get(key);

    if (!raw) {
      throw new UnauthorizedException(
        'Expired identity ticket',
      );
    }

    const identity = JSON.parse(raw) as OidcTicket;

    return { key, raw, identity };
  }

  private async consume(key: string, raw: string) {
    const consumed = await this.redis.client.getdel(key);

    if (consumed !== raw) {
      throw new UnauthorizedException(
        'Identity ticket already consumed',
      );
    }
  }

  async consumeLogin(ticket: string) {
    const { key, raw, identity } =
      await this.read(ticket);

    if (identity.intent.kind !== 'login') {
      throw new UnauthorizedException(
        'Invalid identity ticket intent',
      );
    }

    await this.consume(key, raw);

    return identity;
  }

  async previewLink(
    ticket: string,
    userId: string,
    sessionId: string,
  ) {
    const { key, identity } = await this.read(ticket);

    if (
      identity.intent.kind !== 'link' ||
      identity.intent.userId !== userId ||
      identity.intent.sessionId !== sessionId
    ) {
      throw new UnauthorizedException(
        'Identity linking session mismatch',
      );
    }

    return {
      username: identity.username ?? null,
      displayName: identity.displayName ?? null,
      subject: identity.subject,
      confirmationId: key.slice('oidc:ticket:'.length),
    };
  }

  async consumeLink(
    ticket: string,
    userId: string,
    sessionId: string,
  ) {
    const { key, raw, identity } =
      await this.read(ticket);

    if (
      identity.intent.kind !== 'link' ||
      identity.intent.userId !== userId ||
      identity.intent.sessionId !== sessionId
    ) {
      throw new UnauthorizedException(
        'Identity linking session mismatch',
      );
    }

    await this.consume(key, raw);

    return identity;
  }
}
