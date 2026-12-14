import {
  Injectable,
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';

import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service.js';

export interface VerifiedIdentity {
  issuer: string;
  subject: string;
}

@Injectable()
export class IdentityLinkService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  async resolve(identity: VerifiedIdentity) {
    const link = await this.prisma.externalIdentity.findUnique({
      where: {
        issuer_subject: {
          issuer: identity.issuer,
          subject: identity.subject,
        },
      },
      select: {
        userId: true,
        user: {
          select: { status: true },
        },
      },
    });

    if (!link) {
      return null;
    }

    if (link.user.status !== 'ACTIVE') {
      throw new UnauthorizedException('Account unavailable');
    }

    return link.userId;
  }

  async link(
    userId: string,
    sessionId: string,
    identity: VerifiedIdentity,
  ) {
    try {
      return await this.prisma.$transaction(async tx => {
        const session = await tx.session.findFirst({
          where: {
            id: sessionId,
            userId,
            revokedAt: null,
            expiresAt: { gt: new Date() },
            user: { status: 'ACTIVE' },
          },
          select: { id: true },
        });

        if (!session) {
          throw new UnauthorizedException('Invalid session');
        }

        const existing = await tx.externalIdentity.findUnique({
          where: {
            issuer_subject: {
              issuer: identity.issuer,
              subject: identity.subject,
            },
          },
        });

        if (existing) {
          if (existing.userId !== userId) {
            throw new ConflictException(
              'Identity already linked',
            );
          }

          return { linked: true };
        }

        await tx.externalIdentity.create({
          data: {
            userId,
            issuer: identity.issuer,
            subject: identity.subject,
          },
        });

        return { linked: true };
      }, {
        isolationLevel:
          Prisma.TransactionIsolationLevel.Serializable,
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        ['P2002', 'P2034'].includes(error.code)
      ) {
        throw new ConflictException(
          'Identity linking conflict',
        );
      }

      throw error;
    }
  }

  async status(userId: string, issuer: string) {
    const link = await this.prisma.externalIdentity.findUnique({
      where: {
        userId_issuer: {
          userId,
          issuer,
        },
      },
      select: {
        createdAt: true,
      },
    });

    return {
      linked: Boolean(link),
      linkedAt: link?.createdAt ?? null,
    };
  }
}
