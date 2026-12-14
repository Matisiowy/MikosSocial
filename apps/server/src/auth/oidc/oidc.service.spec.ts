import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { ConfigService } from '@nestjs/config';

import type { RedisService } from '../../redis/redis.service.js';
import { OidcService } from './oidc.service.js';

const mocks = vi.hoisted(() => ({
  discovery: vi.fn(),
  enableNonRepudiationChecks: vi.fn(),
  authorizationCodeGrant: vi.fn(),
  randomState: vi.fn(),
  randomNonce: vi.fn(),
  randomPKCECodeVerifier: vi.fn(),
  calculatePKCECodeChallenge: vi.fn(),
  buildAuthorizationUrl: vi.fn(),
}));

vi.mock('openid-client', () => mocks);

describe('OidcService security', () => {
  const issuer = 'https://id.mikrusmusic.pl/realms/mikos';
  const state = 'valid_test_state_123456789012345';
  const binding = 'a'.repeat(64);

  const callback = new URL(
    `https://social.mikrusmusic.pl/api/v1/auth/oidc/callback?state=${state}&code=test`,
  );

  const config = {};

  const redis = {
    client: {
      get: vi.fn(),
      getdel: vi.fn(),
      set: vi.fn(),
    },
  };

  let service: OidcService;

  function transaction(intent: object = { kind: 'login' }) {
    return JSON.stringify({
      intent,
      verifier: 'test-verifier',
      nonce: 'test-nonce',
      browserBinding: binding,
    });
  }

  function claims(overrides: object = {}) {
    mocks.authorizationCodeGrant.mockResolvedValue({
      claims: () => ({
        iss: issuer,
        sub: 'identity-user-001',
        auth_time: Math.floor(Date.now() / 1000),
        ...overrides,
      }),
    });
  }

  beforeEach(() => {
    vi.resetAllMocks();

    mocks.discovery.mockResolvedValue(config);
    mocks.randomState.mockReturnValue(state);
    mocks.randomNonce.mockReturnValue('test-nonce');
    mocks.randomPKCECodeVerifier.mockReturnValue('test-verifier');
    mocks.calculatePKCECodeChallenge.mockResolvedValue('test-challenge');

    mocks.buildAuthorizationUrl.mockReturnValue(
      new URL(`${issuer}/protocol/openid-connect/auth`),
    );

    redis.client.get.mockResolvedValue(transaction());
    redis.client.getdel.mockResolvedValue(transaction());
    redis.client.set.mockResolvedValue('OK');

    claims();

    service = new OidcService(
      new ConfigService({
        OIDC_ISSUER: issuer,
        OIDC_CLIENT_ID: 'mikossocial-web',
        OIDC_CLIENT_SECRET: 'test-only-secret',
        OIDC_REDIRECT_URI:
          'https://social.mikrusmusic.pl/api/v1/auth/oidc/callback',
      }),
      redis as unknown as RedisService,
    );
  });

  it('rejects invalid state', async () => {
    const url = new URL(callback);
    url.searchParams.set('state', 'invalid');

    await expect(
      service.completeLogin(url, binding),
    ).rejects.toThrow('Invalid OIDC state');

    expect(redis.client.get).not.toHaveBeenCalled();
  });

  it('rejects expired transactions', async () => {
    redis.client.get.mockResolvedValue(null);

    await expect(
      service.completeLogin(callback, binding),
    ).rejects.toThrow('Expired OIDC transaction');
  });

  it('rejects incorrect browser binding', async () => {
    await expect(
      service.completeLogin(callback, 'b'.repeat(64)),
    ).rejects.toThrow('Invalid browser binding');

    expect(redis.client.getdel).not.toHaveBeenCalled();
    expect(mocks.authorizationCodeGrant).not.toHaveBeenCalled();
  });

  it('rejects consumed transactions', async () => {
    redis.client.getdel.mockResolvedValue(null);

    await expect(
      service.completeLogin(callback, binding),
    ).rejects.toThrow('OIDC transaction already consumed');

    expect(mocks.authorizationCodeGrant).not.toHaveBeenCalled();
  });

  it('rejects invalid transaction intent', async () => {
    const raw = transaction({ kind: 'unknown' });

    redis.client.get.mockResolvedValue(raw);
    redis.client.getdel.mockResolvedValue(raw);

    await expect(
      service.completeLogin(callback, binding),
    ).rejects.toThrow('Invalid OIDC intent');
  });

  it('enables ID token signature verification', async () => {
    await service.completeLogin(callback, binding);

    expect(
      mocks.enableNonRepudiationChecks,
    ).toHaveBeenCalledWith(config);
  });

  it('passes PKCE, state and nonce to token validation', async () => {
    await service.completeLogin(callback, binding);

    expect(mocks.authorizationCodeGrant).toHaveBeenCalledWith(
      config,
      callback,
      {
        pkceCodeVerifier: 'test-verifier',
        expectedState: state,
        expectedNonce: 'test-nonce',
        idTokenExpected: true,
      },
    );
  });

  it('rejects an incorrect issuer', async () => {
    claims({ iss: 'https://invalid.example' });

    await expect(
      service.completeLogin(callback, binding),
    ).rejects.toThrow('Invalid identity claims');
  });

  it('rejects missing subject', async () => {
    claims({ sub: undefined });

    await expect(
      service.completeLogin(callback, binding),
    ).rejects.toThrow('Invalid identity claims');
  });

  it('rejects failed token validation', async () => {
    mocks.authorizationCodeGrant.mockRejectedValue(
      new Error('Invalid token'),
    );

    await expect(
      service.completeLogin(callback, binding),
    ).rejects.toThrow('Invalid token');
  });

  it('returns a verified login identity', async () => {
    expect(
      await service.completeLogin(callback, binding),
    ).toEqual({
      issuer,
      subject: 'identity-user-001',
      intent: { kind: 'login' },
    });
  });

  it('requires fresh authentication for linking', async () => {
    const raw = transaction({
      kind: 'link',
      userId: 'local-user',
      sessionId: 'local-session',
    });

    redis.client.get.mockResolvedValue(raw);
    redis.client.getdel.mockResolvedValue(raw);

    claims({
      auth_time: Math.floor(Date.now() / 1000) - 600,
    });

    await expect(
      service.completeLogin(callback, binding),
    ).rejects.toThrow('Fresh authentication required');
  });

  it('preserves the server-side linking intent', async () => {
    const intent = {
      kind: 'link',
      userId: 'local-user',
      sessionId: 'local-session',
    };

    const raw = transaction(intent);

    redis.client.get.mockResolvedValue(raw);
    redis.client.getdel.mockResolvedValue(raw);

    expect(
      await service.completeLogin(callback, binding),
    ).toEqual({
      issuer,
      subject: 'identity-user-001',
      intent,
      username: null,
      displayName: null,
    });
  });

  it('stores transactions with a five-minute TTL', async () => {
    const result = await service.beginLogin();

    expect(result.browserBinding).toMatch(/^[a-f0-9]{64}$/);

    expect(redis.client.set).toHaveBeenCalledWith(
      `oidc:transaction:${state}`,
      expect.any(String),
      'EX',
      300,
    );
  });

  it('requests fresh Keycloak authentication for linking', async () => {
    await service.beginLogin({
      kind: 'link',
      userId: 'local-user',
      sessionId: 'local-session',
    });

    expect(mocks.buildAuthorizationUrl).toHaveBeenCalledWith(
      config,
      expect.objectContaining({
        prompt: 'login',
        max_age: '0',
        code_challenge_method: 'S256',
      }),
    );
  });
});
