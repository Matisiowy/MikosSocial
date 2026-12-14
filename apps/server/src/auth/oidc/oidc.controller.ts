import {
  Controller,
  Body,
  Post,
  HttpCode,
  UseGuards,
  Get,
  Req,
  Res,
  Header,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';

import { OidcService } from './oidc.service.js';
import { OidcTicketService } from './oidc-ticket.service.js';
import { IdentityLinkService } from './identity-link.service.js';
import { AuthService } from '../auth.service.js';
import { JwtAuthGuard } from '../guards/jwt-auth.guard.js';
import { LinkIdentityDto } from '../dto/link-identity.dto.js';
import { ConfirmIdentityDto } from '../dto/confirm-identity.dto.js';
import { requireWebOrigin } from '../utils/web-origin.js';
import type { AuthRequest } from '../../common/auth-request.js';

@Controller('auth/oidc')
export class OidcController {
  constructor(
    private readonly oidc: OidcService,
    private readonly tickets: OidcTicketService,
    private readonly env: ConfigService,
    private readonly auth: AuthService,
    private readonly identities: IdentityLinkService,
  ) {}

  @Get('status')
  @UseGuards(JwtAuthGuard)
  @Header('Cache-Control', 'no-store')
  async status(@Req() req: AuthRequest) {
    return this.identities.status(
      req.user.userId,
      this.env.getOrThrow<string>('OIDC_ISSUER'),
    );
  }

  @Post('link')
  @HttpCode(200)
  @UseGuards(JwtAuthGuard)
  @Header('Cache-Control', 'no-store')
  @Header('Referrer-Policy', 'no-referrer')
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  async link(
    @Body() dto: LinkIdentityDto,
    @Req() req: AuthRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    requireWebOrigin(req);

    await this.auth.verifyCurrentPassword(
      req.user.userId,
      dto.password,
    );

    const transaction = await this.oidc.beginLogin({
      kind: 'link',
      userId: req.user.userId,
      sessionId: req.user.sessionId,
    });

    res.cookie(
      `mikossocial_oidc_${transaction.state}`,
      transaction.browserBinding,
      {
        httpOnly: true,
        secure: true,
        sameSite: 'lax',
        path: '/api/v1/auth/oidc/callback',
        maxAge: 300000,
      },
    );

    return { authorizationUrl: transaction.url };
  }

  @Get('link/pending')
  @UseGuards(JwtAuthGuard)
  @Header('Cache-Control', 'no-store')
  @Header('Referrer-Policy', 'no-referrer')
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  async pendingLink(@Req() req: AuthRequest) {
    return this.tickets.previewLink(
      req.cookies?.mikossocial_oidc_link,
      req.user.userId,
      req.user.sessionId,
    );
  }

  @Post('link/confirm')
  @HttpCode(200)
  @UseGuards(JwtAuthGuard)
  @Header('Cache-Control', 'no-store')
  @Header('Referrer-Policy', 'no-referrer')
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  async confirmLink(
    @Body() dto: ConfirmIdentityDto,
    @Req() req: AuthRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    requireWebOrigin(req);

    await this.auth.verifyCurrentPassword(
      req.user.userId,
      dto.password,
    );

    const ticket = req.cookies?.mikossocial_oidc_link;

    const preview = await this.tickets.previewLink(
      ticket,
      req.user.userId,
      req.user.sessionId,
    );

    if (preview.confirmationId !== dto.confirmationId) {
      throw new UnauthorizedException(
        'Identity confirmation mismatch',
      );
    }

    const identity = await this.tickets.consumeLink(
      ticket,
      req.user.userId,
      req.user.sessionId,
    );

    res.clearCookie('mikossocial_oidc_link', {
      httpOnly: true,
      secure: true,
      sameSite: 'strict',
      path: '/api/v1/auth/oidc',
    });

    await this.identities.link(
      req.user.userId,
      req.user.sessionId,
      identity,
    );

    return {
      status: 'identity_linked',
      accountLinked: true,
    };
  }

  @Post('link/cancel')
  @HttpCode(200)
  @UseGuards(JwtAuthGuard)
  @Header('Cache-Control', 'no-store')
  async cancelLink(
    @Req() req: AuthRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    requireWebOrigin(req);

    const ticket = req.cookies?.mikossocial_oidc_link;

    res.clearCookie('mikossocial_oidc_link', {
      httpOnly: true,
      secure: true,
      sameSite: 'strict',
      path: '/api/v1/auth/oidc',
    });

    if (typeof ticket === 'string') {
      try {
        await this.tickets.consumeLink(
          ticket,
          req.user.userId,
          req.user.sessionId,
        );
      } catch (error) {
        if (!(error instanceof UnauthorizedException)) {
          throw error;
        }
      }
    }

    return { success: true };
  }

  @Get('login')
  @Header('Cache-Control', 'no-store')
  @Header('Referrer-Policy', 'no-referrer')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  async login(@Res() res: Response) {
    const transaction = await this.oidc.beginLogin();

    res.cookie(
      `mikossocial_oidc_${transaction.state}`,
      transaction.browserBinding,
      {
        httpOnly: true,
        secure: true,
        sameSite: 'lax',
        path: '/api/v1/auth/oidc/callback',
        maxAge: 300000,
      },
    );

    return res.redirect(302, transaction.url);
  }

  @Get('callback')
  @Header('Cache-Control', 'no-store')
  @Header('Referrer-Policy', 'no-referrer')
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  async callback(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const callbackUrl = new URL(
      this.env.getOrThrow<string>('OIDC_REDIRECT_URI'),
    );

    const incoming = new URL(
      req.originalUrl,
      callbackUrl.origin,
    );

    callbackUrl.search = incoming.search;

    const state = callbackUrl.searchParams.get('state');

    if (!state || !/^[A-Za-z0-9_-]{20,128}$/.test(state)) {
      throw new UnauthorizedException('Invalid OIDC state');
    }

    const cookieName = `mikossocial_oidc_${state}`;
    const binding = req.cookies?.[cookieName];

    res.clearCookie(cookieName, {
      httpOnly: true,
      secure: true,
      sameSite: 'lax',
      path: '/api/v1/auth/oidc/callback',
    });

    if (
      typeof binding !== 'string' ||
      !/^[a-f0-9]{64}$/.test(binding)
    ) {
      throw new UnauthorizedException(
        'Missing OIDC browser binding',
      );
    }

    const identity = await this.oidc.completeLogin(
      callbackUrl,
      binding,
    );

    if (identity.intent.kind === 'login') {
      const userId = await this.identities.resolve(identity);

      if (!userId) {
        return res.redirect(
          303,
          '/?identity=unlinked',
        );
      }
    }

    const ticket = await this.tickets.issue(identity);

    const linking = identity.intent.kind === 'link';

    res.cookie(
      linking
        ? 'mikossocial_oidc_link'
        : 'mikossocial_oidc_login',
      ticket,
      {
        httpOnly: true,
        secure: true,
        sameSite: 'strict',
        path: linking
          ? '/api/v1/auth/oidc'
          : '/api/v1/auth/web',
        maxAge: 120000,
      },
    );

    return res.redirect(
      303,
      linking
        ? '/?identity=link'
        : '/?identity=login',
    );
  }
}
