import crypto from 'node:crypto';
import type { CookieOptions, RequestHandler, Response } from 'express';
import { SignJWT, jwtVerify } from 'jose';
import { config } from './config.js';
import { selectOne } from './db.js';
import { HttpError } from './errors.js';

/**
 * Sessions
 * --------
 * After sign-in the server sets an HttpOnly cookie holding a signed,
 * expiring token that contains only the user's id. JavaScript in the
 * browser cannot read it. On EVERY request we load the user from the
 * database again, so a deactivated account or a changed role takes
 * effect immediately, even if the old cookie has not expired yet.
 * No session table is needed.
 *
 * CSRF protection (double-submit token)
 * -------------------------------------
 * A random token is stored in a readable `tnb_csrf` cookie. Every
 * POST/PUT/PATCH/DELETE must repeat it in the `X-CSRF-Token` header.
 * Another website can make the browser send cookies, but it cannot
 * read our cookie to copy it into the header. SameSite=Lax adds a
 * second layer.
 */

export interface SessionUser {
  user_id: number;
  first_name: string;
  last_name: string;
  nickname: string;
  email: string;
  phone: string | null;
  role: Role;
  is_active: number;
  created_at: string;
}

/** Stored, trusted roles. A guest is simply a request without a session. */
export type Role = 'user' | 'owner' | 'admin';

declare module 'express-serve-static-core' {
  interface Request {
    user?: SessionUser;
  }
}

export const SESSION_COOKIE = 'tnb_session';
export const CSRF_COOKIE = 'tnb_csrf';
const secretKey = new TextEncoder().encode(config.sessionSecret);

const baseCookie: CookieOptions = {
  sameSite: 'lax',
  secure: config.isProduction,
  path: '/',
};

export async function startSession(res: Response, userId: number) {
  const token = await new SignJWT({})
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(String(userId))
    .setIssuedAt()
    .setExpirationTime(Math.floor((Date.now() + config.sessionMaxAgeMs) / 1000))
    .sign(secretKey);
  res.cookie(SESSION_COOKIE, token, { ...baseCookie, httpOnly: true, maxAge: config.sessionMaxAgeMs });
}

export function endSession(res: Response) {
  res.clearCookie(SESSION_COOKIE, { ...baseCookie, httpOnly: true });
}

export const USER_COLUMNS =
  'user_id, first_name, last_name, nickname, email, phone, role, is_active, created_at';

/** Attach req.user when a valid cookie belongs to an ACTIVE account. */
export const loadUser: RequestHandler = async (req, res, next) => {
  const token = req.cookies?.[SESSION_COOKIE];
  if (!token) return next();
  try {
    const { payload } = await jwtVerify(token, secretKey, { algorithms: ['HS256'] });
    const userId = Number(payload.sub);
    const user = await selectOne<SessionUser>(`SELECT ${USER_COLUMNS} FROM Users WHERE user_id = ?`, [userId]);
    if (user && user.is_active) {
      req.user = user;
    } else {
      endSession(res); // account removed or deactivated
    }
  } catch {
    endSession(res); // expired or tampered cookie
  }
  next();
};

export const requireUser: RequestHandler = (req, _res, next) => {
  if (!req.user) return next(new HttpError(401, 'Please sign in to continue.', 'unauthenticated'));
  next();
};

export const requireAdmin: RequestHandler = (req, _res, next) => {
  if (!req.user) return next(new HttpError(401, 'Please sign in to continue.', 'unauthenticated'));
  if (req.user.role !== 'admin') return next(new HttpError(403, 'Administrator access is required.', 'forbidden'));
  next();
};

/** Store-owner area. The role comes from the database row, never the request. */
export const requireOwner: RequestHandler = (req, _res, next) => {
  if (!req.user) return next(new HttpError(401, 'Please sign in to continue.', 'unauthenticated'));
  if (req.user.role !== 'owner') return next(new HttpError(403, 'A Stall Owner account is required.', 'forbidden'));
  next();
};

/** Issue (or reuse) the CSRF token cookie and return the token. */
export function issueCsrfToken(req: { cookies?: Record<string, string> }, res: Response): string {
  const existing = req.cookies?.[CSRF_COOKIE];
  const token = existing && /^[a-f0-9]{64}$/.test(existing) ? existing : crypto.randomBytes(32).toString('hex');
  res.cookie(CSRF_COOKIE, token, { ...baseCookie, httpOnly: false, maxAge: config.sessionMaxAgeMs });
  return token;
}

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export const csrfProtection: RequestHandler = (req, _res, next) => {
  if (SAFE_METHODS.has(req.method)) return next();
  const cookieToken = req.cookies?.[CSRF_COOKIE];
  const headerToken = req.get('x-csrf-token');
  if (
    !cookieToken ||
    !headerToken ||
    cookieToken.length !== headerToken.length ||
    !crypto.timingSafeEqual(Buffer.from(cookieToken), Buffer.from(headerToken))
  ) {
    return next(new HttpError(403, 'Your security token expired. Refresh the page and try again.', 'csrf'));
  }
  next();
};
