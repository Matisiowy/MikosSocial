import { OidcTicketService } from './oidc/oidc-ticket.service.js';
import { IdentityLinkService } from './oidc/identity-link.service.js';
import { OidcService } from './oidc/oidc.service.js';
import { OidcController } from './oidc/oidc.controller.js';
import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';

import { AuthService } from './auth.service.js';
import { AuthController } from './auth.controller.js';
import { WebAuthController } from './web-auth.controller.js';
import { JwtStrategy } from './strategies/jwt.strategy.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';

@Module({
  imports: [
    PassportModule.register({
      defaultStrategy: 'jwt',
    }),
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const secret = config.getOrThrow<string>('JWT_SECRET');

        if (secret.length < 64) {
          throw new Error('JWT_SECRET is too short');
        }

        return {
          secret,
          signOptions: {
            expiresIn: 900,
            algorithm: 'HS256',
            issuer: 'mikossocial-api',
            audience: 'mikossocial',
          },
        };
      },
    }),
  ],
  controllers: [AuthController, WebAuthController, OidcController],
  providers: [
    OidcTicketService,
    IdentityLinkService,
    OidcService,
    AuthService,
    JwtStrategy,
    JwtAuthGuard,
  ],
  exports: [
    AuthService,
    JwtAuthGuard,
    JwtModule,
  ],
})
export class AuthModule {}
