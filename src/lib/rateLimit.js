import crypto from 'crypto';
import net from 'net';

/**
 * Distributed-capable Rate Limiter for Next.js API Routes (Vercel-compatible).
 *
 * Security & production guarantees:
 * - Production (NODE_ENV=production) is strictly FAIL-CLOSED:
 *   Requires an HTTPS UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN.
 *   Never falls back to per-instance in-memory limiting in production.
 *   If Upstash is missing, misconfigured, unreachable, or returns an error,
 *   returns HTTP 503 Service Unavailable with a generic message.
 * - Uses an atomic Redis Lua script via Upstash REST API (single round-trip:
 *   INCR + PEXPIRE + PTTL) eliminating race conditions and orphaned keys without TTL.
 * - Client IP extraction only trusts Vercel edge headers (x-vercel-forwarded-for /
 *   x-real-ip) when actually running on Vercel (VERCEL=1). Off Vercel, ignores
 *   user-controlled forwarding headers and uses req.socket.remoteAddress.
 * - Client identifiers are IP-validated and SHA-256 hashed before forming Redis keys,
 *   preventing key injection or delimiter manipulation.
 */

const globalForRateLimit = globalThis;

if (!globalForRateLimit.__foodlyRateLimitStore) {
  globalForRateLimit.__foodlyRateLimitStore = new Map();
}

const memoryStore = globalForRateLimit.__foodlyRateLimitStore;

const UPSTASH_TIMEOUT_MS = 5000;

// Atomic fixed-window counter: guarantees every incremented key has a positive PTTL.
const ATOMIC_FIXED_WINDOW_LUA = `
local current = redis.call('INCR', KEYS[1])
if current == 1 then
  redis.call('PEXPIRE', KEYS[1], ARGV[1])
end
local pttl = redis.call('PTTL', KEYS[1])
if pttl < 0 then
  redis.call('PEXPIRE', KEYS[1], ARGV[1])
  pttl = tonumber(ARGV[1])
end
return {current, pttl}
`;

function normalizeIpCandidate(raw) {
  if (typeof raw !== 'string') return null;
  let ip = raw.trim();
  if (!ip || ip.length > 64) return null;

  // Strip IPv4-mapped IPv6 prefix (e.g. ::ffff:127.0.0.1 -> 127.0.0.1)
  if (ip.toLowerCase().startsWith('::ffff:')) {
    ip = ip.slice(7);
  }

  // Strip IPv6 zone ID if present (e.g. fe80::1%eth0)
  const zoneIdx = ip.indexOf('%');
  if (zoneIdx !== -1) {
    ip = ip.slice(0, zoneIdx);
  }

  return net.isIP(ip) ? ip : null;
}

/**
 * Extract the trusted client IP without letting callers spoof headers to bypass limits.
 * - On Vercel (VERCEL=1): trust Vercel-managed edge headers (x-vercel-forwarded-for, x-real-ip).
 * - Off Vercel: ignore spoofable forwarding headers and rely on req.socket.remoteAddress.
 */
export function getClientIp(req) {
  const headers = req?.headers || {};

  if (process.env.VERCEL === '1') {
    const vercelFwd = headers['x-vercel-forwarded-for'];
    if (typeof vercelFwd === 'string' && vercelFwd.trim()) {
      const candidate = normalizeIpCandidate(vercelFwd.split(',')[0]);
      if (candidate) return candidate;
    }

    const realIp = headers['x-real-ip'];
    if (typeof realIp === 'string' && realIp.trim()) {
      const candidate = normalizeIpCandidate(realIp);
      if (candidate) return candidate;
    }
  }

  const remoteAddr = normalizeIpCandidate(req?.socket?.remoteAddress);
  return remoteAddr || 'unknown';
}

function buildSafeRateLimitKey(name, clientIp) {
  const safeName = String(name || 'default').replace(/[^a-zA-Z0-9_-]/g, '_');
  const hashedIp = crypto.createHash('sha256').update(String(clientIp)).digest('hex').slice(0, 32);
  return `foodly:rl:${safeName}:${hashedIp}`;
}

function getValidatedUpstashConfig() {
  const rawUrl = typeof process.env.UPSTASH_REDIS_REST_URL === 'string'
    ? process.env.UPSTASH_REDIS_REST_URL.trim()
    : '';
  const rawToken = typeof process.env.UPSTASH_REDIS_REST_TOKEN === 'string'
    ? process.env.UPSTASH_REDIS_REST_TOKEN.trim()
    : '';

  if (!rawUrl || !rawToken) {
    return null;
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(rawUrl);
  } catch {
    throw new Error('Invalid UPSTASH_REDIS_REST_URL configuration.');
  }

  if (parsedUrl.protocol !== 'https:') {
    throw new Error('UPSTASH_REDIS_REST_URL must use HTTPS.');
  }

  return {
    baseUrl: rawUrl.replace(/\/+$/, ''),
    token: rawToken,
  };
}

async function checkUpstashLimit(config, key, limit, windowMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTASH_TIMEOUT_MS);

  try {
    const res = await fetch(config.baseUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(['EVAL', ATOMIC_FIXED_WINDOW_LUA, '1', key, String(windowMs)]),
      signal: controller.signal,
    });

    if (!res.ok) {
      throw new Error(`Upstash REST returned HTTP ${res.status}`);
    }

    const json = await res.json();
    if (!json || json.error || !Array.isArray(json.result) || json.result.length < 2) {
      throw new Error('Unexpected response from distributed rate-limit store.');
    }

    const count = Number(json.result[0]);
    const pttl = Number(json.result[1]);
    if (!Number.isFinite(count) || !Number.isFinite(pttl)) {
      throw new Error('Non-numeric counter returned from distributed rate-limit store.');
    }

    const resetAt = Date.now() + Math.max(pttl, 1000);
    return {
      allowed: count <= limit,
      remaining: Math.max(0, limit - count),
      resetAt,
    };
  } finally {
    clearTimeout(timer);
  }
}

function checkMemoryLimit(key, limit, windowMs) {
  const now = Date.now();

  if (memoryStore.size > 1000) {
    for (const [k, entry] of memoryStore.entries()) {
      if (entry.resetAt <= now) {
        memoryStore.delete(k);
      }
    }
  }

  const existing = memoryStore.get(key);
  if (!existing || existing.resetAt <= now) {
    const entry = { count: 1, resetAt: now + windowMs };
    memoryStore.set(key, entry);
    return {
      allowed: true,
      remaining: Math.max(0, limit - 1),
      resetAt: entry.resetAt,
    };
  }

  existing.count += 1;
  return {
    allowed: existing.count <= limit,
    remaining: Math.max(0, limit - existing.count),
    resetAt: existing.resetAt,
  };
}

function sendServiceUnavailable(res) {
  res.status(503).json({
    error: 'Xizmat vaqtincha mavjud emas. Iltimos, birozdan so‘ng qayta urinib ko‘ring.',
  });
  return { allowed: false, unavailable: true };
}

/**
 * Apply rate limiting to a Next.js Pages Router API route.
 * - Sends HTTP 429 automatically when limit is exceeded.
 * - In production, fails closed (HTTP 503) if Upstash is missing, invalid, or unavailable.
 */
export async function applyRateLimit(req, res, { name, limit, windowMs, message }) {
  const isProduction = process.env.NODE_ENV === 'production';
  const clientIp = getClientIp(req);
  const key = buildSafeRateLimitKey(name, clientIp);

  let upstashConfig = null;
  try {
    upstashConfig = getValidatedUpstashConfig();
  } catch (err) {
    console.error('[RateLimit] Configuration error:', err.message);
    if (isProduction) {
      return sendServiceUnavailable(res);
    }
  }

  let result;
  if (isProduction) {
    if (!upstashConfig) {
      console.error(
        '[RateLimit] Production rate-limit store is not configured (missing UPSTASH_REDIS_REST_URL or UPSTASH_REDIS_REST_TOKEN). Failing closed.'
      );
      return sendServiceUnavailable(res);
    }

    try {
      result = await checkUpstashLimit(upstashConfig, key, limit, windowMs);
    } catch (err) {
      console.error('[RateLimit] Distributed rate-limit check failed in production. Failing closed:', err.message);
      return sendServiceUnavailable(res);
    }
  } else if (upstashConfig) {
    try {
      result = await checkUpstashLimit(upstashConfig, key, limit, windowMs);
    } catch (err) {
      console.error('[RateLimit] Distributed store unavailable in non-production:', err.message);
      result = checkMemoryLimit(key, limit, windowMs);
    }
  } else {
    result = checkMemoryLimit(key, limit, windowMs);
  }

  const retryAfterSeconds = Math.max(1, Math.ceil((result.resetAt - Date.now()) / 1000));

  res.setHeader('X-RateLimit-Limit', String(limit));
  res.setHeader('X-RateLimit-Remaining', String(result.remaining));
  res.setHeader('X-RateLimit-Reset', String(Math.ceil(result.resetAt / 1000)));

  if (!result.allowed) {
    res.setHeader('Retry-After', String(retryAfterSeconds));
    res.status(429).json({
      error: message || 'Juda ko‘p so‘rov yuborildi. Iltimos, birozdan so‘ng qayta urinib ko‘ring.',
    });
    return { allowed: false };
  }

  return { allowed: true };
}
