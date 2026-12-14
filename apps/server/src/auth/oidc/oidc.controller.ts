import {
  Controller,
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

@Controller('auth/oidc')
export class OidcController {
  constructor(
    private readonly oidc: OidcService,
    private readonly env: ConfigService,
  ) {}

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

    await this.oidc.completeLogin(callbackUrl, binding);

    return {
      status: 'identity_verified',
      accountLinked: false,
      message: 'Mikos Identity authentication successful',
    };
  }
}
