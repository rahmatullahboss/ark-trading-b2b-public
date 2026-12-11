import type { APIRoute } from 'astro';
import { applySecurityHeaders } from '../../lib/security';

export const prerender = false;

export const GET: APIRoute = () => {
  const response = Response.json({ message: 'Ark Trading API is running!' });
  applySecurityHeaders(response.headers);
  return response;
};
