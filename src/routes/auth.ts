import { Hono } from 'hono';
import { getCookie, setCookie, deleteCookie } from 'hono/cookie';
import { pbkdf2Sync, createHash } from 'node:crypto';
import type { Env } from '../worker';
import { z } from 'zod';
import { zValidator } from '@hono/zod-validator';
import { HTTPException } from 'hono/http-exception';
import { getSession, putSession, deleteSession } from '../lib/session';
import { getClientIp, verifyTurnstile } from '../lib/security';

const auth = new Hono<{ Bindings: Env }>();

const loginSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1),
  turnstileToken: z.string().optional(),
});

// Timing-Attack resistant string comparison
function secureCompare(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; ++i) {
    mismatch |= (a.charCodeAt(i) ^ b.charCodeAt(i));
  }
  return mismatch === 0;
}

const PBKDF2_ITERATIONS = 100_000;

async function hashPassword(password: string, salt: string): Promise<string> {
  return pbkdf2Sync(password, salt, PBKDF2_ITERATIONS, 32, 'sha256').toString('hex');
}

// Legacy SHA-256 hash for migration — used to verify old passwords, then re-hash with PBKDF2
async function legacySha256Hash(password: string, salt: string): Promise<string> {
  return createHash('sha256').update(salt + password).digest('hex');
}

// KV-based rate limiter — shared across global edge isolates via SESSION KV
async function isRateLimited(kv: KVNamespace, prefix: string, ip: string, max = 5): Promise<boolean> {
  const key = `rl_${prefix}:${ip}`;
  const count = parseInt(await kv.get(key) || '0');
  if (count >= max) return true;
  await kv.put(key, (count + 1).toString(), { expirationTtl: 60 });
  return false;
}

// Login
auth.post('/login', zValidator('json', loginSchema), async (c) => {
  // Rate limit: 5 login attempts per IP per 60s
  const ip = getClientIp(c.req.raw.headers);
  if (await isRateLimited(c.env.SESSION, 'auth', ip)) {
    throw new HTTPException(429, { message: 'Too many login attempts. Please try again later.' });
  }

  const { username, password, turnstileToken } = c.req.valid('json');

  if (turnstileToken) {
    const turnstile = await verifyTurnstile(c.env.TURNSTILE_SECRET_KEY, turnstileToken, ip);
    if (!turnstile.ok) {
      throw new HTTPException(400, { message: turnstile.message || 'Security verification failed.' });
    }
  }

  // Get user with salt
  const user = await c.env.DB.prepare('SELECT id, password_hash, salt FROM users WHERE username = ?')
    .bind(username)
    .first<{ id: string; password_hash: string; salt: string }>();

  if (!user) {
    throw new HTTPException(401, { message: 'Invalid credentials' });
  }

  // Check legacy first so old accounts can log in and be migrated without
  // hitting unsupported PBKDF2 iteration counts in the Workers runtime.
  const legacyHash = await legacySha256Hash(password, user.salt);
  let matched = secureCompare(legacyHash, user.password_hash);

  if (matched) {
    const newHash = await hashPassword(password, user.salt);
    await c.env.DB.prepare('UPDATE users SET password_hash = ? WHERE id = ?')
      .bind(newHash, user.id)
      .run();
  } else {
    const passwordHash = await hashPassword(password, user.salt);
    matched = secureCompare(passwordHash, user.password_hash);
  }

  if (!matched) {
    throw new HTTPException(401, { message: 'Invalid credentials' });
  }

  const sessionId = crypto.randomUUID();
  // Store session in KV (best-effort) and D1 (authoritative fallback) for 7 days
  const SESSION_TTL = 60 * 60 * 24 * 7;
  await putSession(c.env.SESSION, c.env.DB, sessionId, user.id, SESSION_TTL);

  setCookie(c, 'auth_session', sessionId, {
    httpOnly: true,
    secure: true,
    sameSite: 'Strict',
    maxAge: 60 * 60 * 24 * 7,
    path: '/',
  });

  c.header('Cache-Control', 'no-store');
  return c.json({ message: 'Logged in successfully' });
});

// Logout
auth.post('/logout', async (c) => {
  const sessionId = getCookie(c, 'auth_session');
  if (sessionId) {
    await deleteSession(c.env.SESSION, c.env.DB, sessionId);
  }

  deleteCookie(c, 'auth_session', { path: '/' });
  c.header('Cache-Control', 'no-store');
  return c.json({ message: 'Logged out' });
});

// Check Session
auth.get('/me', async (c) => {
  const sessionId = getCookie(c, 'auth_session');
  if (!sessionId) {
    c.header('Cache-Control', 'no-store');
    return c.json({ user: null }, 401);
  }

  const userId = await getSession(c.env.SESSION, c.env.DB, sessionId);
  if (!userId) {
    c.header('Cache-Control', 'no-store');
    return c.json({ user: null }, 401);
  }

  const user = await c.env.DB.prepare('SELECT username FROM users WHERE id = ?').bind(userId).first();
  c.header('Cache-Control', 'no-store');
  return c.json({ user: user ? { username: user.username } : null });
});

export default auth;
