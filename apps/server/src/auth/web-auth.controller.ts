import {
  Body,
  Controller,
  Post,
  Req,
  Res,
  HttpCode,
  Header,
  UnauthorizedException,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';

import { AuthService } from './auth.service.js';
import { OidcTicketService } from './oidc/oidc-ticket.service.js';
import {
  WebLoginDto,
  WebRegisterDto,
} from './dto/web-auth.dto.js';

import { requireWebOrigin } from './utils/web-origin.js';

import {
  setSessionCookie,
  clearSessionCookie,
  readSessionCookie,
  readRememberCookie,
} from './utils/session-cookie.js';

interface SessionTokens {
  accessToken: string;
  refreshToken: string;
  sessionId: string;
  tokenType: string;
  expiresIn: number;
}

@Controller('auth/web')
export class WebAuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly tickets: OidcTicketService,
  ) {}

  private async issueSession(
    req: Request,
    res: Response,
    tokens: SessionTokens,
    remember: boolean,
  ) {
    const session = await this.auth.getWebSession(
      tokens.sessionId,
    );

    setSessionCookie(
      req,
      res,
      tokens.refreshToken,
      remember,
      session.expiresAt,
    );

    return {
      user: session.user,
      accessToken: tokens.accessToken,
      sessionId: tokens.sessionId,
      tokenType: tokens.tokenType,
      expiresIn: tokens.expiresIn,
    };
  }

  @Post('register')
  @Header('Cache-Control', 'no-store')
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  async register(
    @Body() dto: WebRegisterDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    requireWebOrigin(req);

    const { remember = false, ...credentials } = dto;

    const tokens = await this.auth.register(
      credentials,
      req.headers['user-agent'],
    );

    return this.issueSession(req, res, tokens, remember);
  }

  @Post('login')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  async login(
    @Body() dto: WebLoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    requireWebOrigin(req);

    const { remember = false, ...credentials } = dto;

    const tokens = await this.auth.login(
      credentials,
      req.headers['user-agent'],
    );

    const previousToken = readSessionCookie(req);

    if (previousToken) {
      await this.auth.logoutByRefreshToken(previousToken);
    }

    return this.issueSession(req, res, tokens, remember);
  }

  @Post('oidc/exchange')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @Header('Referrer-Policy', 'no-referrer')
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  async exchangeIdentity(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    requireWebOrigin(req);

    const ticket = req.cookies?.mikossocial_oidc_login;

    res.clearCookie('mikossocial_oidc_login', {
      httpOnly: true,
      secure: true,
      sameSite: 'strict',
      path: '/api/v1/auth/web',
    });

    const identity = await this.tickets.consumeLogin(ticket);

    const tokens = await this.auth.loginWithIdentity(
      identity.issuer,
      identity.subject,
      req.headers['user-agent'],
    );

    const previousToken = readSessionCookie(req);

    if (previousToken) {
      await this.auth.logoutByRefreshToken(previousToken);
    }

    return this.issueSession(req, res, tokens, false);
  }

  @Post('refresh')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    requireWebOrigin(req);

    const token = readSessionCookie(req);

    if (!token) {
      throw new UnauthorizedException('Invalid session');
    }

    const tokens = await this.auth.refresh(token);

    return this.issueSession(
      req,
      res,
      tokens,
      readRememberCookie(req),
    );
  }

  @Post('logout')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    requireWebOrigin(req);

    const token = readSessionCookie(req);

    if (token) {
      await this.auth.logoutByRefreshToken(token);
    }

    clearSessionCookie(req, res);

    return { success: true };
  }
}
