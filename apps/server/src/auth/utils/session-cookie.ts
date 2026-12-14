import type {
  Request,
  Response,
  CookieOptions,
} from 'express';

const SESSION_COOKIE = 'mikossocial_refresh';
const REMEMBER_COOKIE = 'mikossocial_remember';

function cookieOptions(req: Request): CookieOptions {
  return {
    httpOnly: true,
    secure:
      req.secure ||
      process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/api/v1/auth/web',
  };
}

export function setSessionCookie(
  req: Request,
  res: Response,
  token: string,
  remember: boolean,
  expiresAt: Date,
): void {
  const options = cookieOptions(req);

  if (remember) {
    options.maxAge = Math.max(
      0,
      expiresAt.getTime() - Date.now(),
    );
  }

  res.cookie(SESSION_COOKIE, token, options);
  res.cookie(
    REMEMBER_COOKIE,
    remember ? '1' : '0',
    options,
  );
}

export function clearSessionCookie(
  req: Request,
  res: Response,
): void {
  const options = cookieOptions(req);

  res.clearCookie(SESSION_COOKIE, options);
  res.clearCookie(REMEMBER_COOKIE, options);
}

export function readSessionCookie(
  req: Request,
): string | undefined {
  const token: unknown = req.cookies?.[SESSION_COOKIE];

  return typeof token === 'string' &&
    /^[a-f0-9]{128}$/.test(token)
    ? token
    : undefined;
}

export function readRememberCookie(
  req: Request,
): boolean {
  return req.cookies?.[REMEMBER_COOKIE] === '1';
}
