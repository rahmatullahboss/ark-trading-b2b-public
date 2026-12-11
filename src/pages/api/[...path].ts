/**
 * API Catch-All — Delegates all /api/* requests to the Hono app.
 * 
 * In Astro 6 with Cloudflare adapter, the Astro entrypoint handles all requests.
 * Server endpoints with `prerender = false` run on-demand in the Workers runtime.
 * We import env from 'cloudflare:workers' (Astro.locals.runtime.env is removed in Astro 6).
 */
import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import app from '../../worker';
import type { NewsletterQueueMessage } from '../../lib/newsletter';

export const prerender = false;

type RuntimeBindings = {
  DB: D1Database;
  BUCKET: R2Bucket;
  SESSION: KVNamespace;
  ASSETS: Fetcher;
  NEWSLETTER_QUEUE?: Queue<NewsletterQueueMessage>;
  ADMIN_SETUP_TOKEN?: string;
  ADMIN_ALLOWED_IPS?: string;
  BREVO_API_KEY?: string;
  BREVO_FROM_EMAIL?: string;
  BREVO_FROM_NAME?: string;
  BREVO_INBOUND_PARSE_TOKEN?: string;
  NEWSLETTER_REPLY_TO?: string;
  TURNSTILE_SECRET_KEY?: string;
  TURNSTILE_SITE_KEY?: string;
};

// Helper: Create a Hono-compatible request with Cloudflare bindings
async function handleWithHono(request: Request, executionContext: ExecutionContext): Promise<Response> {
  // Hono expects env bindings passed via the fetch handler's second argument.
  // We reconstruct the env object from 'cloudflare:workers' imports.
  const runtimeEnv = env as unknown as RuntimeBindings;
  const bindings = {
    DB: runtimeEnv.DB,
    BUCKET: runtimeEnv.BUCKET,
    SESSION: runtimeEnv.SESSION,
    ASSETS: runtimeEnv.ASSETS,
    NEWSLETTER_QUEUE: runtimeEnv.NEWSLETTER_QUEUE,
    ADMIN_SETUP_TOKEN: runtimeEnv.ADMIN_SETUP_TOKEN,
    ADMIN_ALLOWED_IPS: runtimeEnv.ADMIN_ALLOWED_IPS,
    BREVO_API_KEY: runtimeEnv.BREVO_API_KEY,
    BREVO_FROM_EMAIL: runtimeEnv.BREVO_FROM_EMAIL,
    BREVO_FROM_NAME: runtimeEnv.BREVO_FROM_NAME,
    BREVO_INBOUND_PARSE_TOKEN: runtimeEnv.BREVO_INBOUND_PARSE_TOKEN,
    NEWSLETTER_REPLY_TO: runtimeEnv.NEWSLETTER_REPLY_TO,
    TURNSTILE_SECRET_KEY: runtimeEnv.TURNSTILE_SECRET_KEY,
    TURNSTILE_SITE_KEY: runtimeEnv.TURNSTILE_SITE_KEY,
    WAIT_UNTIL: executionContext.waitUntil.bind(executionContext),
  };

  return app.fetch(request, bindings);
}

// Handle all HTTP methods
export const ALL: APIRoute = async ({ request, locals }) => {
  return handleWithHono(request, locals.cfContext);
};
