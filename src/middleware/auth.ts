import { getCookie } from 'hono/cookie';
import { createMiddleware } from 'hono/factory';
import { HTTPException } from 'hono/http-exception';
import type { Env } from '../worker';
import { getSession } from '../lib/session';

// Fix #14: Proper Hono Variables typing instead of `as never` hack
type AuthVariables = {
  userId: string;
};

export const requireAuth = createMiddleware<{
  Bindings: Env;
  Variables: AuthVariables;
}>(async (c, next) => {
  const sessionId = getCookie(c, 'auth_session');

  if (!sessionId) {
    throw new HTTPException(401, { message: 'Unauthorized' });
  }

  const userId = await getSession(c.env.SESSION, c.env.DB, sessionId);

  if (!userId) {
    throw new HTTPException(401, { message: 'Session expired' });
  }

  c.set('userId', userId);

  await next();
});
