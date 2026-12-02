import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import * as cookie from 'cookie';
import { prisma } from './prisma.js';

const SESSION_COOKIE_NAME = 'foodly_session';
const DEV_FALLBACK_SESSION_SECRET = 'foodly_super_secure_session_secret_2026_dev';
const MIN_PRODUCTION_SECRET_LENGTH = 32;
const SESSION_MAX_AGE = 30 * 24 * 60 * 60; // 30 days in seconds

/**
 * Resolve and validate the session signing secret.
 * - In production: SESSION_SECRET MUST be explicitly configured, >= 32 chars,
 *   and must not match the development fallback secret. Throws a clear
 *   configuration error without ever logging or exposing secret values.
 * - In development/test: uses SESSION_SECRET if provided, otherwise falls back
 *   to a development-only secret so local workflows continue undisturbed.
 */
export function getSessionSecret() {
  const rawSecret = typeof process.env.SESSION_SECRET === 'string'
    ? process.env.SESSION_SECRET.trim()
    : '';

  if (process.env.NODE_ENV === 'production') {
    if (!rawSecret) {
      throw new Error(
        'Server configuration error: SESSION_SECRET environment variable is required in production.'
      );
    }
    if (rawSecret.length < MIN_PRODUCTION_SECRET_LENGTH) {
      throw new Error(
        `Server configuration error: SESSION_SECRET must be at least ${MIN_PRODUCTION_SECRET_LENGTH} characters in production.`
      );
    }
    if (rawSecret === DEV_FALLBACK_SESSION_SECRET) {
      throw new Error(
        'Server configuration error: SESSION_SECRET must not use the development fallback value in production.'
      );
    }
    return rawSecret;
  }

  return rawSecret || DEV_FALLBACK_SESSION_SECRET;
}

function serializeCookie(name, value, options = {}) {
  if (typeof cookie.serialize === 'function') {
    return cookie.serialize(name, value, options);
  }
  if (typeof cookie.stringifySetCookie === 'function') {
    return cookie.stringifySetCookie({
      name,
      value,
      ...options,
    });
  }
  // Safe zero-dependency fallback
  const parts = [`${encodeURIComponent(name)}=${encodeURIComponent(value)}`];
  if (options.maxAge !== undefined) parts.push(`Max-Age=${options.maxAge}`);
  if (options.path) parts.push(`Path=${options.path}`);
  if (options.httpOnly) parts.push('HttpOnly');
  if (options.secure) parts.push('Secure');
  if (options.sameSite) parts.push(`SameSite=${options.sameSite}`);
  return parts.join('; ');
}

function parseCookies(cookieHeader) {
  if (!cookieHeader || typeof cookieHeader !== 'string') return {};
  if (typeof cookie.parse === 'function') {
    return cookie.parse(cookieHeader);
  }
  if (typeof cookie.parseCookie === 'function') {
    return cookie.parseCookie(cookieHeader);
  }
  // Safe zero-dependency fallback
  return Object.fromEntries(
    cookieHeader.split(';').map(c => {
      const [k, ...v] = c.trim().split('=');
      return [decodeURIComponent(k), decodeURIComponent(v.join('='))];
    })
  );
}

/**
 * Standardize phone number format for storage and lookup.
 * e.g. "+998 (90) 123-45-67" -> "+998901234567"
 */
export function normalizePhone(rawPhone) {
  if (!rawPhone) return null;
  const digits = rawPhone.replace(/\D/g, '');
  if (!digits) return null;
  if (digits.startsWith('998') && digits.length === 12) {
    return `+${digits}`;
  }
  if (digits.length === 9) {
    return `+998${digits}`;
  }
  return `+${digits}`;
}

export async function hashPassword(plainPassword) {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(plainPassword, salt);
}

export async function verifyPassword(plainPassword, passwordHash) {
  if (!plainPassword || !passwordHash) return false;
  return bcrypt.compare(plainPassword, passwordHash);
}

/**
 * Sign session payload: "payloadBase64.signature"
 */
export function signSession(payload) {
  const secret = getSessionSecret();
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = crypto
    .createHmac('sha256', secret)
    .update(data)
    .digest('base64url');
  return `${data}.${signature}`;
}

/**
 * Verify and decode session token
 */
export function verifySessionToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [data, signature] = parts;
  const secret = getSessionSecret();
  const expectedSignature = crypto
    .createHmac('sha256', secret)
    .update(data)
    .digest('base64url');

  if (
    signature.length !== expectedSignature.length ||
    !crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSignature))
  ) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
    if (payload.exp && Date.now() / 1000 > payload.exp) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

/**
 * Attach HttpOnly session cookie to response
 */
export function setSessionCookie(res, user) {
  const payload = {
    userId: user.id,
    exp: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE,
  };
  const token = signSession(payload);
  const cookieHeader = serializeCookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: SESSION_MAX_AGE,
    path: '/',
  });
  res.setHeader('Set-Cookie', cookieHeader);
}

/**
 * Clear session cookie
 */
export function clearSessionCookie(res) {
  const cookieHeader = serializeCookie(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 0,
    path: '/',
  });
  res.setHeader('Set-Cookie', cookieHeader);
}

/**
 * Extract authenticated user and active memberships from request
 */
export async function getSessionUser(req) {
  const cookies = parseCookies(req.headers.cookie || '');
  const token = cookies[SESSION_COOKIE_NAME];
  if (!token) return null;

  let session;
  try {
    session = verifySessionToken(token);
  } catch (err) {
    console.error('[Auth] Session verification failed due to server configuration:', err.message);
    return null;
  }
  if (!session || !session.userId) return null;

  try {
    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      include: {
        customerProfiles: {
          orderBy: { isDefault: 'desc' },
        },
        memberships: {
          where: { isActive: true },
          include: {
            restaurant: {
              select: { id: true, name: true, slug: true, isActive: true },
            },
          },
        },
      },
    });

    if (!user || !user.isActive) return null;

    // Never leak passwordHash
    const { passwordHash, ...safeUser } = user;
    return safeUser;
  } catch (err) {
    console.error('Error fetching session user:', err);
    return null;
  }
}

/**
 * Higher-order API middleware requiring authentication
 */
export function requireAuth(handler) {
  return async (req, res) => {
    const user = await getSessionUser(req);
    if (!user) {
      return res.status(401).json({ error: 'Avtorizatsiyadan o‘tish talab etiladi.' });
    }
    req.user = user;
    return handler(req, res);
  };
}

/**
 * Higher-order API middleware requiring SUPER_ADMIN or Active Staff Membership
 */
export function requireAdminOrStaff(handler) {
  return async (req, res) => {
    const user = await getSessionUser(req);
    if (!user) {
      return res.status(401).json({ error: 'Avtorizatsiyadan o‘tish talab etiladi.' });
    }

    const isSuperAdmin = user.globalRole === 'SUPER_ADMIN';
    const isStaff = user.memberships && user.memberships.length > 0;

    if (!isSuperAdmin && !isStaff) {
      return res.status(403).json({ error: 'Boshqaruv paneliga kirish huquqi yo‘q.' });
    }

    req.user = user;
    return handler(req, res);
  };
}

/**
 * Higher-order API middleware requiring authenticated SUPER_ADMIN role
 */
export function requireSuperAdmin(handler) {
  return async (req, res) => {
    const user = await getSessionUser(req);
    if (!user) {
      return res.status(401).json({ error: 'Avtorizatsiyadan o‘tish talab etiladi.' });
    }

    if (user.globalRole !== 'SUPER_ADMIN') {
      return res.status(403).json({ error: 'Ushbu amal faqat Super Admin uchun ruxsat etilgan.' });
    }

    req.user = user;
    return handler(req, res);
  };
}

/**
 * Higher-order API middleware requiring platform COURIER, in-house restaurant COURIER, or SUPER_ADMIN
 */
export function requireCourier(handler) {
  return async (req, res) => {
    const user = await getSessionUser(req);
    if (!user) {
      return res.status(401).json({ error: 'Avtorizatsiyadan o‘tish talab etiladi.' });
    }

    const isSuperAdmin = user.globalRole === 'SUPER_ADMIN';
    const isPlatformCourier = user.globalRole === 'COURIER';
    const isRestaurantCourier =
      Array.isArray(user.memberships) &&
      user.memberships.some((m) => m.isActive && m.role === 'COURIER');

    if (!isSuperAdmin && !isPlatformCourier && !isRestaurantCourier) {
      return res.status(403).json({ error: 'Kuryer paneliga kirish huquqi yo‘q.' });
    }

    req.user = user;
    return handler(req, res);
  };
}
