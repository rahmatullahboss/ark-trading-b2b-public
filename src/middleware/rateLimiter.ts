import { createMiddleware } from 'hono/factory';
import { HTTPException } from 'hono/http-exception';
import { getClientIp } from '../lib/security';
import type { Env } from '../worker';

// Simple in-memory structure since workers restart frequently.
// For high availability or multi-colo sync, use Durable Objects or KV.
const hits = new Map<string, { count: number; resetAt: number }>();

export const rateLimiter = (options: { windowMs: number; limit: number }) => {
  return createMiddleware<{ Bindings: Env }>(async (c, next) => {
    const ip = getClientIp(c.req.raw.headers);
    const now = Date.now();
    const key = `ratelimit_${ip}_${c.req.path}`;

    let record = hits.get(key);

    if (!record) {
      record = { count: 1, resetAt: now + options.windowMs };
      hits.set(key, record);
    } else {
      if (now > record.resetAt) {
        record.count = 1;
        record.resetAt = now + options.windowMs;
      } else {
        record.count++;
        if (record.count > options.limit) {
          throw new HTTPException(429, { message: 'Too Many Requests' });
        }
      }
    }

    // Clean up old entries arbitrarily
    if (Math.random() < 0.01) {
      for (const [k, v] of hits.entries()) {
        if (Date.now() > v.resetAt) {
          hits.delete(k);
        }
      }
    }

    c.res.headers.set('X-RateLimit-Limit', options.limit.toString());
    c.res.headers.set('X-RateLimit-Remaining', Math.max(0, options.limit - record.count).toString());
    c.res.headers.set('X-RateLimit-Reset', record.resetAt.toString());

    await next();
  });
};
