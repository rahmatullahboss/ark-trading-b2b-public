/**
 * Hono API Application
 * 
 * Pure API router — no static asset serving.
 * Astro handles static pages and admin SPA via its own build output.
 * This app is mounted at /api/* via src/pages/api/[...path].ts
 */
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { csrf } from 'hono/csrf';
import { HTTPException } from 'hono/http-exception';
import productsRouter from './routes/products';
import authRouter from './routes/auth';
import uploadRouter from './routes/upload';
import blogRouter from './routes/blog';
import galleryRouter from './routes/gallery';
import inquiriesRouter from './routes/inquiries';
import partnersRouter from './routes/partners';
import marketingRouter from './routes/marketing';
import analyticsRouter from './routes/analytics';
import subscribersRouter from './routes/subscribers';
import settingsRouter from './routes/settings';
import machineGuideRouter from './routes/machineGuide';
import categoriesRouter from './routes/categories';
import type { NewsletterQueueMessage } from './lib/newsletter';
import {
  applySecurityHeaders,
  getClientIp,
  getCorsOrigin,
  isAdminApiRequest,
  isAllowedOrigin,
  isIpAllowed,
} from './lib/security';

export type Env = {
  DB: D1Database;
  BUCKET: R2Bucket;
  SESSION: KVNamespace;
  ASSETS: Fetcher;
  NEWSLETTER_QUEUE?: Queue<NewsletterQueueMessage>;
  BREVO_API_KEY?: string;
  BREVO_FROM_EMAIL?: string;
  BREVO_FROM_NAME?: string;
  BREVO_INBOUND_PARSE_TOKEN?: string;
  NEWSLETTER_REPLY_TO?: string;
  TURNSTILE_SITE_KEY?: string;
  TURNSTILE_SECRET_KEY?: string;
  ADMIN_ALLOWED_IPS?: string;
  ADMIN_SETUP_TOKEN?: string;
  WAIT_UNTIL?: (promise: Promise<unknown>) => void;
};

const app = new Hono<{ Bindings: Env }>().basePath('/api');

// Global Error Handler — consistent { error: string } format
app.onError(async (err, c) => {
  console.error(`[ERROR] ${err.message}`);
  if (err instanceof HTTPException) {
    return c.json({ error: err.message }, err.status);
  }
  return c.json({ error: 'Internal Server Error' }, 500);
});

// Security headers middleware (SEC-04)
app.use('*', async (c, next) => {
  await next();
  applySecurityHeaders(c.res.headers);
});

// Limit admin API access to approved networks when an allow list is configured.
app.use('*', async (c, next) => {
  const allowList = c.env.ADMIN_ALLOWED_IPS?.trim();
  if (
    allowList &&
    isAdminApiRequest(c.req.path, c.req.method) &&
    !isIpAllowed(getClientIp(c.req.raw.headers), allowList)
  ) {
    throw new HTTPException(403, { message: 'Admin access is not allowed from this IP.' });
  }

  await next();
});

const csrfMiddleware = csrf({ origin: isAllowedOrigin });

app.use('*', async (c, next) => {
  if (c.req.path === '/api/inquiries/inbound/brevo') {
    await next();
    return;
  }

  return csrfMiddleware(c, next);
});

// Dynamic CORS — only allow production domain and localhost in dev
app.use('*', cors({
  origin: (origin) => {
    return getCorsOrigin(origin || null);
  },
  credentials: true,
}));

// Health check
app.get('/', (c) => {
  return c.json({ message: 'Ark Trading API is running!' });
});

import { yards as yardsRouter } from './routes/yards';

// Mount route groups
app.route('/auth', authRouter);
app.route('/products', productsRouter);
app.route('/upload', uploadRouter);
app.route('/blog', blogRouter);
app.route('/gallery', galleryRouter);
app.route('/inquiries', inquiriesRouter);
app.route('/partners', partnersRouter);
app.route('/subscribers', subscribersRouter);
app.route('/marketing', marketingRouter);
app.route('/yards', yardsRouter);
app.route('/analytics', analyticsRouter);
app.route('/settings', settingsRouter);
app.route('/machine-guides', machineGuideRouter);
app.route('/categories', categoriesRouter);

export default app;
