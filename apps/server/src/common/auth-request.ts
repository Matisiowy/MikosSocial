import type { Request } from 'express';

export interface AuthPrincipal {
  userId: string;
  sessionId: string;
}

export type AuthRequest = Request & {
  user: AuthPrincipal;
};
