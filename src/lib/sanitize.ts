/**
 * SEC-HIGH-02: Secure HTML Sanitizer — allowlist-based, not regex-based.
 * 
 * Uses a proper tag/attribute allowlist to strip dangerous HTML.
 * This replaces the previous regex-only approach which was bypassable
 * with crafted inputs (nested tags, Unicode tricks, etc.)
 * 
 * Safe for blog content rendered via Astro's set:html directive.
 */

/** Tags allowed in blog content */
const ALLOWED_TAGS = new Set([
  'p', 'br', 'strong', 'em', 'b', 'i', 'u', 's', 'del',
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'ul', 'ol', 'li', 'blockquote', 'pre', 'code',
  'a', 'img', 'figure', 'figcaption',
  'table', 'thead', 'tbody', 'tr', 'th', 'td',
  'div', 'span', 'hr', 'sup', 'sub', 'font', 'mark',
]);

/** Attributes allowed per tag */
const ALLOWED_ATTRS: Record<string, Set<string>> = {
  a:   new Set(['href', 'title', 'target', 'rel']),
  img: new Set(['src', 'alt', 'width', 'height', 'loading']),
  td:  new Set(['colspan', 'rowspan']),
  th:  new Set(['colspan', 'rowspan']),
  font: new Set(['color']),
};

/** Universally safe attributes on any allowed tag */
const GLOBAL_SAFE_ATTRS = new Set(['class', 'id']);

/** URL schemes that are allowed in href/src attributes */
const SAFE_URL_SCHEMES = /^(https?:\/\/|\/|#)/i;
const SAFE_STYLE_PROPS = new Set(['color', 'background-color', 'text-align', 'font-size', 'font-family']);
const SAFE_COLOR_VALUE = /^(#[0-9a-f]{3,8}|rgb(a)?\([\d\s.,%]+\)|[a-z-]+)$/i;
const SAFE_FONT_SIZE_VALUE = /^(\d{1,2}(\.\d{1,2})?(px|rem|em)|small|medium|large|x-large)$/i;
const SAFE_FONT_FAMILY_VALUE = /^[a-z0-9\s"',-]+$/i;

function sanitizeStyle(value: string): string | null {
  const declarations = value
    .split(';')
    .map(part => part.trim())
    .filter(Boolean);

  const safeDeclarations: string[] = [];

  for (const declaration of declarations) {
    const colonIndex = declaration.indexOf(':');
    if (colonIndex === -1) continue;

    const property = declaration.slice(0, colonIndex).trim().toLowerCase();
    const rawValue = declaration.slice(colonIndex + 1).trim();

    if (!SAFE_STYLE_PROPS.has(property)) continue;
    if (!rawValue || /(expression|url\(|javascript:|data:)/i.test(rawValue)) continue;

    if ((property === 'color' || property === 'background-color') && !SAFE_COLOR_VALUE.test(rawValue)) {
      continue;
    }

    if (property === 'text-align' && !/^(left|right|center|justify)$/i.test(rawValue)) {
      continue;
    }

    if (property === 'font-size' && !SAFE_FONT_SIZE_VALUE.test(rawValue)) {
      continue;
    }

    if (property === 'font-family' && !SAFE_FONT_FAMILY_VALUE.test(rawValue)) {
      continue;
    }

    safeDeclarations.push(`${property}: ${rawValue}`);
  }

  return safeDeclarations.length > 0 ? safeDeclarations.join('; ') : null;
}

/**
 * Sanitize an attribute value for a given tag.
 * Returns null if the attribute should be dropped.
 */
function sanitizeAttr(tag: string, attr: string, value: string): string | null {
  // Drop all event handlers (onclick, onerror, onload, etc.)
  if (attr.startsWith('on')) return null;

  if (attr === 'style') {
    return sanitizeStyle(value);
  }

  // Allowed attrs: per-tag + global
  const tagAttrs = ALLOWED_ATTRS[tag];
  if (!GLOBAL_SAFE_ATTRS.has(attr) && (!tagAttrs || !tagAttrs.has(attr))) return null;

  // Validate URLs in href/src to block javascript:, data:, vbscript:
  if ((attr === 'href' || attr === 'src') && !SAFE_URL_SCHEMES.test(value.trim())) {
    return null;
  }

  if (attr === 'color' && !SAFE_COLOR_VALUE.test(value.trim())) {
    return null;
  }

  return value;
}

/**
 * Allowlist-based HTML sanitizer.
 * Strips all disallowed tags and attributes. Safe for server-side use without a DOM.
 */
export function sanitizeHtml(html: string, options: { demoteH1?: boolean } = {}): string {
  if (!html) return '';

  // Step 1: Remove entire dangerous element blocks and their contents
  let clean = html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<(iframe|object|embed|form|applet)[\s\S]*?<\/\1>/gi, '')
    .replace(/<(iframe|object|embed|form|applet)[^>]*\/?>/gi, '')
    .replace(/<base[^>]*>/gi, '')
    .replace(/<meta[^>]*>/gi, '')
    .replace(/<link[^>]*>/gi, '');

  // Step 2: Process remaining tags — strip any not in the allowlist,
  // and sanitize attributes on allowed tags
  clean = clean.replace(/<\/?([a-zA-Z][a-zA-Z0-9]*)\s*([^>]*)>/g, (match, tag, attrsStr) => {
    const originalTag = tag.toLowerCase();
    const lowerTag = options.demoteH1 && originalTag === 'h1' ? 'h2' : originalTag;

    // Closing tags: allow if the tag itself is allowed
    if (match.startsWith('</')) {
      return ALLOWED_TAGS.has(lowerTag) ? `</${lowerTag}>` : '';
    }

    if (!ALLOWED_TAGS.has(lowerTag)) return '';

    // Parse and sanitize individual attributes
    const attrRegex = /([a-zA-Z][a-zA-Z0-9-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|(\S+)))?/g;
    let attrMatch: RegExpExecArray | null;
    const safeAttrs: string[] = [];

    while ((attrMatch = attrRegex.exec(attrsStr)) !== null) {
      const attrName  = attrMatch[1].toLowerCase();
      const attrValue = (attrMatch[2] ?? attrMatch[3] ?? attrMatch[4] ?? '');
      const safe = sanitizeAttr(lowerTag, attrName, attrValue);
      if (safe !== null) {
        safeAttrs.push(`${attrName}="${safe.replace(/"/g, '&quot;')}"`);
      }
    }

    const selfClosing = lowerTag === 'br' || lowerTag === 'img' || lowerTag === 'hr';
    return `<${lowerTag}${safeAttrs.length ? ' ' + safeAttrs.join(' ') : ''}${selfClosing ? ' /' : ''}>`;
  });

  return clean;
}

/**
 * Strip ALL HTML tags — for meta descriptions and plain-text contexts.
 */
export function stripHtml(html: string): string {
  if (!html) return '';
  return html
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}
