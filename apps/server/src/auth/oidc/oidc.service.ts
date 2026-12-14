import {
  Injectable,
  UnauthorizedException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomBytes } from 'node:crypto';
import * as oidc from 'openid-client';

import { RedisService } from '../../redis/redis.service.js';

export type OidcIntent =
  | { kind: 'login' }
  | {
      kind: 'link';
      userId: string;
      sessionId: string;
    };

interface OidcTransaction {
  intent: OidcIntent;
  verifier: string;
  nonce: string;
  browserBinding: string;
}

@Injectable()
export class OidcService {
  private configuration?: Promise<oidc.Configuration>;

  constructor(
    private readonly env: ConfigService,
    private readonly redis: RedisService,
  ) {}

  private getConfiguration() {
    if (!this.configuration) {
      this.configuration = oidc.discovery(
        new URL(this.env.getOrThrow<string>('OIDC_ISSUER')),
        this.env.getOrThrow<string>('OIDC_CLIENT_ID'),
        this.env.getOrThrow<string>('OIDC_CLIENT_SECRET'),
      ).then((config) => {
        oidc.enableNonRepudiationChecks(config);
        return config;
      }).catch(() => {
        this.configuration = undefined;
        throw new ServiceUnavailableException(
          'Mikos Identity unavailable',
        );
      });
    }

    return this.configuration;
  }

  async beginLogin(
    intent: OidcIntent = { kind: 'login' },
  ) {
    const config = await this.getConfiguration();

    const state = oidc.randomState();
    const nonce = oidc.randomNonce();
    const verifier = oidc.randomPKCECodeVerifier();
    const challenge =
      await oidc.calculatePKCECodeChallenge(verifier);

    const browserBinding = randomBytes(32).toString('hex');

    const transaction: OidcTransaction = {
      intent,
      verifier,
      nonce,
      browserBinding,
    };

    await this.redis.client.set(
      `oidc:transaction:${state}`,
      JSON.stringify(transaction),
      'EX',
      300,
    );

    const url = oidc.buildAuthorizationUrl(config, {
      redirect_uri:
        this.env.getOrThrow<string>('OIDC_REDIRECT_URI'),
      response_type: 'code',
      scope: 'openid profile email',
      code_challenge: challenge,
      code_challenge_method: 'S256',
      state,
      nonce,
      ...(intent.kind === 'link'
        ? { prompt: 'login', max_age: '0' }
        : {}),
    });

    return {
      url: url.toString(),
      state,
      browserBinding,
    };
  }

  async completeLogin(
    callbackUrl: URL,
    browserBinding: string,
  ) {
    const state = callbackUrl.searchParams.get('state');

    if (!state || !/^[A-Za-z0-9_-]{20,128}$/.test(state)) {
      throw new UnauthorizedException('Invalid OIDC state');
    }

    const key = `oidc:transaction:${state}`;
    const raw = await this.redis.client.get(key);

    if (!raw) {
      throw new UnauthorizedException(
        'Expired OIDC transaction',
      );
    }

    const transaction = JSON.parse(raw) as OidcTransaction;

    if (transaction.browserBinding !== browserBinding) {
      throw new UnauthorizedException(
        'Invalid browser binding',
      );
    }

    const consumed = await this.redis.client.getdel(key);

    if (consumed !== raw) {
      throw new UnauthorizedException(
        'OIDC transaction already consumed',
      );
    }

    if (
      !transaction.intent ||
      !['login', 'link'].includes(transaction.intent.kind)
    ) {
      throw new UnauthorizedException('Invalid OIDC intent');
    }

    const config = await this.getConfiguration();

    const tokens = await oidc.authorizationCodeGrant(
      config,
      callbackUrl,
      {
        pkceCodeVerifier: transaction.verifier,
        expectedState: state,
        expectedNonce: transaction.nonce,
        idTokenExpected: true,
      },
    );

    const claims = tokens.claims();

    if (
      !claims ||
      typeof claims.sub !== 'string' ||
      claims.iss !==
        this.env.getOrThrow<string>('OIDC_ISSUER')
    ) {
      throw new UnauthorizedException(
        'Invalid identity claims',
      );
    }

    if (transaction.intent.kind === 'link') {
      const now = Math.floor(Date.now() / 1000);

      if (
        typeof claims.auth_time !== 'number' ||
        claims.auth_time > now + 30 ||
        now - claims.auth_time > 330
      ) {
        throw new UnauthorizedException(
          'Fresh authentication required',
        );
      }
    }

    return {
      issuer: claims.iss,
      subject: claims.sub,
      ...(transaction.intent.kind === 'link'
        ? {
            username:
              typeof claims.preferred_username === 'string'
                ? claims.preferred_username.slice(0, 128)
                : null,
            displayName:
              typeof claims.name === 'string'
                ? claims.name.slice(0, 128)
                : null,
          }
        : {}),
      intent: transaction.intent,
    };
  }
}
