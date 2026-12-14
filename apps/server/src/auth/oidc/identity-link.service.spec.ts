import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';

import { IdentityLinkService } from './identity-link.service.js';
import type { PrismaService } from '../../prisma/prisma.service.js';

describe('IdentityLinkService', () => {
  const identity = {
    issuer: 'https://id.mikrusmusic.pl/realms/mikos',
    subject: 'keycloak-user-001',
  };

  const userId = 'local-user-001';
  const sessionId = 'local-session-001';

  const tx = {
    session: {
      findFirst: vi.fn(),
    },
    externalIdentity: {
      findUnique: vi.fn(),
      create: vi.fn(),
    },
  };

  const prisma = {
    externalIdentity: {
      findUnique: vi.fn(),
    },
    $transaction: vi.fn(),
  };

  let service: IdentityLinkService;

  beforeEach(() => {
    vi.resetAllMocks();

    prisma.$transaction.mockImplementation(
      async (callback) => callback(tx),
    );

    tx.session.findFirst.mockResolvedValue({
      id: sessionId,
    });

    tx.externalIdentity.findUnique.mockResolvedValue(null);
    tx.externalIdentity.create.mockResolvedValue({});

    service = new IdentityLinkService(
      prisma as unknown as PrismaService,
    );
  });

  it('resolves an active linked account', async () => {
    prisma.externalIdentity.findUnique.mockResolvedValue({
      userId,
      user: { status: 'ACTIVE' },
    });

    expect(await service.resolve(identity)).toBe(userId);
  });

  it('returns null for an unknown identity', async () => {
    prisma.externalIdentity.findUnique.mockResolvedValue(null);

    expect(await service.resolve(identity)).toBeNull();
  });

  it.each(['SUSPENDED', 'DEACTIVATED'])(
    'rejects a %s account',
    async status => {
      prisma.externalIdentity.findUnique.mockResolvedValue({
        userId,
        user: { status },
      });

      await expect(
        service.resolve(identity),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    },
  );

  it('links an identity to an active session', async () => {
    expect(
      await service.link(userId, sessionId, identity),
    ).toEqual({ linked: true });

    expect(tx.externalIdentity.create).toHaveBeenCalledWith({
      data: {
        userId,
        ...identity,
      },
    });
  });

  it('rejects an invalid or revoked session', async () => {
    tx.session.findFirst.mockResolvedValue(null);

    await expect(
      service.link(userId, sessionId, identity),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    expect(tx.externalIdentity.create).not.toHaveBeenCalled();
  });

  it('checks ownership and expiration of the session', async () => {
    await service.link(userId, sessionId, identity);

    expect(tx.session.findFirst).toHaveBeenCalledWith({
      where: {
        id: sessionId,
        userId,
        revokedAt: null,
        expiresAt: { gt: expect.any(Date) },
        user: { status: 'ACTIVE' },
      },
      select: { id: true },
    });
  });

  it('rejects an identity owned by another user', async () => {
    tx.externalIdentity.findUnique.mockResolvedValue({
      userId: 'another-user',
    });

    await expect(
      service.link(userId, sessionId, identity),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(tx.externalIdentity.create).not.toHaveBeenCalled();
  });

  it('allows an existing link to the same account', async () => {
    tx.externalIdentity.findUnique.mockResolvedValue({
      userId,
    });

    expect(
      await service.link(userId, sessionId, identity),
    ).toEqual({ linked: true });

    expect(tx.externalIdentity.create).not.toHaveBeenCalled();
  });

  it('reports an unlinked account', async () => {
    prisma.externalIdentity.findUnique.mockResolvedValue(null);

    expect(
      await service.status(userId, identity.issuer),
    ).toEqual({
      linked: false,
      linkedAt: null,
    });
  });

  it('reports an existing account link', async () => {
    const createdAt = new Date();

    prisma.externalIdentity.findUnique.mockResolvedValue({
      createdAt,
    });

    expect(
      await service.status(userId, identity.issuer),
    ).toEqual({
      linked: true,
      linkedAt: createdAt,
    });
  });
});
