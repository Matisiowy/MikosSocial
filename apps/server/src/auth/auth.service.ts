import {
  Injectable,
  ConflictException,
  UnauthorizedException,
  OnModuleInit,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Prisma } from '@prisma/client';
import { randomBytes, createHash } from 'node:crypto';
import * as argon2 from 'argon2';

import { PrismaService } from '../prisma/prisma.service.js';
import { RegisterDto } from './dto/register.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { accountSelect } from './auth.select.js';

const ACCESS_TTL = 900;
const SESSION_TTL = 30 * 24 * 60 * 60 * 1000;

const passwordOptions: argon2.HashOptions = {
  type: argon2.argon2id,
  memoryCost: 65536,
  timeCost: 3,
  parallelism: 1,
};

@Injectable()
export class AuthService implements OnModuleInit {
  private dummyHash!: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async onModuleInit(): Promise<void> {
    this.dummyHash = await argon2.hash(
      randomBytes(32).toString('hex'),
      passwordOptions,
    );
  }

  private hashToken(token: string): string {
    return createHash('sha256')
      .update(token)
      .digest('hex');
  }

  private async issueTokens(
    userId: string,
    sessionId: string,
    refreshToken: string,
  ) {
    return {
      accessToken: await this.jwt.signAsync({
        sub: userId,
        sid: sessionId,
      }),
      refreshToken,
      sessionId,
      tokenType: 'Bearer',
      expiresIn: ACCESS_TTL,
    };
  }

  private async createSession(
    userId: string,
    deviceName?: string,
    userAgent?: string,
  ) {
    const refreshToken = randomBytes(64).toString('hex');

    const session = await this.prisma.session.create({
      data: {
        userId,
        refreshTokenHash: this.hashToken(refreshToken),
        deviceName,
        userAgent: userAgent?.slice(0, 512),
        expiresAt: new Date(Date.now() + SESSION_TTL),
      },
    });

    return this.issueTokens(
      userId,
      session.id,
      refreshToken,
    );
  }

  async register(dto: RegisterDto, userAgent?: string) {
    const username = dto.username.toLowerCase();
    const email = dto.email.trim().toLowerCase();

    const passwordHash = await argon2.hash(
      dto.password,
      passwordOptions,
    );

    try {
      const user = await this.prisma.user.create({
        data: {
          username,
          email,
          passwordHash,
          profile: {
            create: {
              displayName: dto.displayName.trim(),
            },
          },
        },
        select: accountSelect,
      });

      const tokens = await this.createSession(
        user.id,
        undefined,
        userAgent,
      );

      return { user, ...tokens };
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'Username or email is already in use',
        );
      }

      throw error;
    }
  }

  async login(dto: LoginDto, userAgent?: string) {
    const identifier = dto.identifier.trim().toLowerCase();

    const account = await this.prisma.user.findFirst({
      where: {
        OR: [
          { username: identifier },
          { email: identifier },
        ],
      },
      select: {
        id: true,
        passwordHash: true,
        status: true,
      },
    });

    const valid = await argon2.verify(
      account?.passwordHash ?? this.dummyHash,
      dto.password,
    );

    if (
      !account ||
      !account.passwordHash ||
      !valid ||
      account.status !== 'ACTIVE'
    ) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const user = await this.me(account.id);

    const tokens = await this.createSession(
      account.id,
      dto.deviceName,
      userAgent,
    );

    return { user, ...tokens };
  }

  async loginWithIdentity(
    issuer: string,
    subject: string,
    userAgent?: string,
  ) {
    const identity = await this.prisma.externalIdentity.findUnique({
      where: {
        issuer_subject: {
          issuer,
          subject,
        },
      },
      select: {
        userId: true,
        user: {
          select: { status: true },
        },
      },
    });

    if (
      !identity ||
      identity.user.status !== 'ACTIVE'
    ) {
      throw new UnauthorizedException(
        'Linked account unavailable',
      );
    }

    const user = await this.me(identity.userId);

    const tokens = await this.createSession(
      identity.userId,
      'Mikos Identity',
      userAgent,
    );

    return { user, ...tokens };
  }

  async verifyCurrentPassword(
    userId: string,
    password: string,
  ): Promise<void> {
    const account = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        passwordHash: true,
        status: true,
      },
    });

    const valid = await argon2.verify(
      account?.passwordHash ?? this.dummyHash,
      password,
    );

    if (
      !account ||
      account.status !== 'ACTIVE' ||
      !account.passwordHash ||
      !valid
    ) {
      throw new UnauthorizedException(
        'Invalid credentials',
      );
    }
  }

  async refresh(refreshToken: string) {
    const oldHash = this.hashToken(refreshToken);
    const now = new Date();

    const session = await this.prisma.session.findUnique({
      where: { refreshTokenHash: oldHash },
      include: {
        user: {
          select: { status: true },
        },
      },
    });

    if (
      !session ||
      session.revokedAt ||
      session.expiresAt <= now ||
      session.user.status !== 'ACTIVE'
    ) {
      throw new UnauthorizedException('Invalid session');
    }

    const newToken = randomBytes(64).toString('hex');

    const result = await this.prisma.session.updateMany({
      where: {
        id: session.id,
        refreshTokenHash: oldHash,
        revokedAt: null,
        expiresAt: { gt: now },
        user: { status: 'ACTIVE' },
      },
      data: {
        refreshTokenHash: this.hashToken(newToken),
        lastUsedAt: now,
      },
    });

    if (result.count !== 1) {
      throw new UnauthorizedException('Invalid session');
    }

    return this.issueTokens(
      session.userId,
      session.id,
      newToken,
    );
  }

  async logout(userId: string, sessionId: string) {
    await this.prisma.session.updateMany({
      where: {
        id: sessionId,
        userId,
        revokedAt: null,
      },
      data: {
        revokedAt: new Date(),
      },
    });

    return { success: true };
  }

  async getWebSession(sessionId: string) {
    const session = await this.prisma.session.findFirst({
      where: {
        id: sessionId,
        revokedAt: null,
        expiresAt: { gt: new Date() },
        user: { status: 'ACTIVE' },
      },
      select: {
        expiresAt: true,
        user: { select: accountSelect },
      },
    });

    if (!session) {
      throw new UnauthorizedException('Invalid session');
    }

    return session;
  }

  async logoutByRefreshToken(refreshToken: string) {
    await this.prisma.session.updateMany({
      where: {
        refreshTokenHash: this.hashToken(refreshToken),
        revokedAt: null,
      },
      data: {
        revokedAt: new Date(),
      },
    });

    return { success: true };
  }

  async me(userId: string) {
    const user = await this.prisma.user.findFirst({
      where: {
        id: userId,
        status: 'ACTIVE',
      },
      select: accountSelect,
    });

    if (!user) {
      throw new UnauthorizedException('Account unavailable');
    }

    return user;
  }
}
