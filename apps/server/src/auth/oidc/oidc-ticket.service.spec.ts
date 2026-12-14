import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { createHash } from 'node:crypto';

import { OidcTicketService } from './oidc-ticket.service.js';
import type { OidcTicket } from './oidc-ticket.service.js';
import type { RedisService } from '../../redis/redis.service.js';

describe('OidcTicketService', () => {
  const storage = new Map<string, string>();

  const redis = {
    client: {
      set: vi.fn(),
      get: vi.fn(),
      getdel: vi.fn(),
    },
  };

  const login: OidcTicket = {
    issuer: 'https://id.mikrusmusic.pl/realms/mikos',
    subject: 'identity-user-001',
    intent: { kind: 'login' },
  };

  const link: OidcTicket = {
    ...login,
    intent: {
      kind: 'link',
      userId: 'local-user',
      sessionId: 'local-session',
    },
  };

  let service: OidcTicketService;

  beforeEach(() => {
    vi.resetAllMocks();
    storage.clear();

    redis.client.set.mockImplementation(
      async (key: string, value: string) => {
        if (storage.has(key)) return null;

        storage.set(key, value);
        return 'OK';
      },
    );

    redis.client.get.mockImplementation(
      async (key: string) => storage.get(key) ?? null,
    );

    redis.client.getdel.mockImplementation(
      async (key: string) => {
        const value = storage.get(key) ?? null;
        storage.delete(key);
        return value;
      },
    );

    service = new OidcTicketService(
      redis as unknown as RedisService,
    );
  });

  it('issues a random 256-bit ticket', async () => {
    const first = await service.issue(login);
    const second = await service.issue(login);

    expect(first).toMatch(/^[a-f0-9]{64}$/);
    expect(second).not.toBe(first);
  });

  it('stores a hashed ticket with a 120-second TTL', async () => {
    const ticket = await service.issue(login);

    const hash = createHash('sha256')
      .update(ticket)
      .digest('hex');

    expect(redis.client.set).toHaveBeenCalledWith(
      `oidc:ticket:${hash}`,
      JSON.stringify(login),
      'EX',
      120,
      'NX',
    );
  });

  it('consumes a valid login ticket', async () => {
    const ticket = await service.issue(login);

    expect(
      await service.consumeLogin(ticket),
    ).toEqual(login);
  });

  it('rejects ticket replay', async () => {
    const ticket = await service.issue(login);

    await service.consumeLogin(ticket);

    await expect(
      service.consumeLogin(ticket),
    ).rejects.toThrow('Expired identity ticket');
  });

  it('rejects malformed tickets', async () => {
    await expect(
      service.consumeLogin('invalid'),
    ).rejects.toThrow('Invalid identity ticket');
  });

  it('rejects unknown or expired tickets', async () => {
    await expect(
      service.consumeLogin('a'.repeat(64)),
    ).rejects.toThrow('Expired identity ticket');
  });

  it('rejects link tickets at the login endpoint', async () => {
    const ticket = await service.issue(link);

    await expect(
      service.consumeLogin(ticket),
    ).rejects.toThrow('Invalid identity ticket intent');
  });

  it('rejects login tickets at the linking endpoint', async () => {
    const ticket = await service.issue(login);

    await expect(
      service.consumeLink(
        ticket,
        'local-user',
        'local-session',
      ),
    ).rejects.toThrow('Identity linking session mismatch');
  });

  it('rejects a different local user', async () => {
    const ticket = await service.issue(link);

    await expect(
      service.consumeLink(
        ticket,
        'another-user',
        'local-session',
      ),
    ).rejects.toThrow('Identity linking session mismatch');
  });

  it('rejects a different local session', async () => {
    const ticket = await service.issue(link);

    await expect(
      service.consumeLink(
        ticket,
        'local-user',
        'another-session',
      ),
    ).rejects.toThrow('Identity linking session mismatch');
  });

  it('accepts the original linking session', async () => {
    const ticket = await service.issue(link);

    expect(
      await service.consumeLink(
        ticket,
        'local-user',
        'local-session',
      ),
    ).toEqual(link);
  });

  it('previews verified identity without consuming ticket', async () => {
    const identity = {
      ...link,
      username: 'test-user',
      displayName: 'Test User',
    };

    const ticket = await service.issue(identity);

    const preview = await service.previewLink(
      ticket,
      'local-user',
      'local-session',
    );

    expect(preview).toEqual({
      username: 'test-user',
      displayName: 'Test User',
      subject: identity.subject,
      confirmationId: createHash('sha256')
        .update(ticket)
        .digest('hex'),
    });

    expect(redis.client.getdel).not.toHaveBeenCalled();

    expect(
      await service.consumeLink(
        ticket,
        'local-user',
        'local-session',
      ),
    ).toEqual(identity);
  });

  it('rejects preview from another session', async () => {
    const ticket = await service.issue(link);

    await expect(
      service.previewLink(
        ticket,
        'local-user',
        'another-session',
      ),
    ).rejects.toThrow('Identity linking session mismatch');
  });

  it('rejects preview of a login ticket', async () => {
    const ticket = await service.issue(login);

    await expect(
      service.previewLink(
        ticket,
        'local-user',
        'local-session',
      ),
    ).rejects.toThrow('Identity linking session mismatch');
  });

  it('rejects preview of a consumed ticket', async () => {
    const ticket = await service.issue(link);

    await service.consumeLink(
      ticket,
      'local-user',
      'local-session',
    );

    await expect(
      service.previewLink(
        ticket,
        'local-user',
        'local-session',
      ),
    ).rejects.toThrow('Expired identity ticket');
  });

  it('allows only one concurrent consumption', async () => {
    const ticket = await service.issue(login);

    const results = await Promise.allSettled([
      service.consumeLogin(ticket),
      service.consumeLogin(ticket),
    ]);

    expect(
      results.filter(r => r.status === 'fulfilled'),
    ).toHaveLength(1);

    expect(
      results.filter(r => r.status === 'rejected'),
    ).toHaveLength(1);
  });
});
