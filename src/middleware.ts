import { defineMiddleware } from 'astro:middleware';
import { getCanonicalRedirectUrl } from './lib/canonicalRedirect';
import { getOptimizedUploadPath } from './lib/siteMedia';

export const onRequest = defineMiddleware((context, next) => {
  const { request, url } = context;

  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return next();
  }

  const redirectUrl = getCanonicalRedirectUrl(url.toString());
  if (redirectUrl) {
    return context.redirect(redirectUrl, 301);
  }

  const accept = request.headers.get('accept') || '';
  const webpPath = accept.includes('image/webp')
    ? getOptimizedUploadPath(url.pathname)
    : null;

  if (webpPath) {
    return new Response(null, {
      status: 302,
      headers: {
        Location: webpPath + url.search,
        'Cache-Control': 'public, max-age=86400',
      },
    });
  }

  return next();
});
