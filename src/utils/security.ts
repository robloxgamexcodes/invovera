/**
 * Security utilities for static rendering, JSON-LD serialization, URL validation,
 * and external link attributes.
 */

const SAFE_URL_PROTOCOLS = new Set(['http:', 'https:', 'mailto:', 'tel:']);

const ALLOWED_SVG_TAGS = new Set([
  'svg',
  'path',
  'circle',
  'rect',
  'line',
  'polygon',
  'polyline',
  'ellipse',
  'g',
  'title',
]);

const ALLOWED_SVG_ATTRS = new Set([
  'xmlns',
  'viewbox',
  'width',
  'height',
  'class',
  'fill',
  'stroke',
  'stroke-width',
  'stroke-linecap',
  'stroke-linejoin',
  'd',
  'cx',
  'cy',
  'r',
  'rx',
  'ry',
  'x',
  'y',
  'x1',
  'y1',
  'x2',
  'y2',
  'points',
  'fill-rule',
  'clip-rule',
  'aria-hidden',
]);

/**
 * Serializes JSON-LD safely for embedding inside `<script type="application/ld+json">`.
 * Escapes `<`, `>`, `&`, and Unicode line separators so untrusted strings cannot break
 * out of the `<script>` tag with `</script>` or `<!--`.
 */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data, null, 2)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

/**
 * Returns true if the URL points to an external origin (`http://`, `https://`, or `//`).
 */
export function isExternalUrl(url: string | undefined): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  return /^(https?:)?\/\//i.test(trimmed);
}

/**
 * Validates and sanitizes a URL for use in `href` or `action` attributes.
 * Blocks `javascript:`, `data:`, `vbscript:`, and control characters.
 */
export function sanitizeUrl(url: string | undefined, fallback = '#'): string {
  if (!url) return fallback;
  const trimmed = url.trim();
  if (!trimmed) return fallback;

  // Reject ASCII control characters or whitespace obfuscation inside schemes
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f]/.test(trimmed)) {
    return fallback;
  }

  // Allow relative paths, query strings, and fragment identifiers
  if (
    trimmed.startsWith('/') ||
    trimmed.startsWith('./') ||
    trimmed.startsWith('../') ||
    trimmed.startsWith('#') ||
    trimmed.startsWith('?')
  ) {
    // Reject protocol-relative URLs unless explicitly handled as external http(s)
    if (trimmed.startsWith('//')) {
      return `https:${trimmed}`;
    }
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (SAFE_URL_PROTOCOLS.has(parsed.protocol.toLowerCase())) {
      return trimmed;
    }
  } catch {
    // Relative path without leading slash (e.g. "docs") if it has no colon scheme
    if (!trimmed.includes(':')) {
      return trimmed;
    }
  }

  return fallback;
}

/**
 * Returns `target="_blank"` and `rel="noopener noreferrer"` attributes for external links.
 */
export function getExternalLinkProps(href: string | undefined): {
  target?: '_blank';
  rel?: 'noopener noreferrer';
} {
  if (!isExternalUrl(href)) {
    return {};
  }
  return {
    target: '_blank',
    rel: 'noopener noreferrer',
  };
}

/**
 * Strictly sanitizes an SVG markup string using an element and attribute allowlist.
 * Returns an empty string if the input is not a safe `<svg>` fragment.
 */
export function sanitizeSvg(input: string): string {
  const trimmed = input.trim();
  if (!/^<svg\b/i.test(trimmed) || !/<\/svg>\s*$/i.test(trimmed)) {
    return '';
  }

  // Strip HTML comments and CDATA blocks
  const withoutComments = trimmed
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, '');

  // Reject any text content outside tags
  const betweenTags = withoutComments.replace(/<[^>]*>/g, '').trim();
  if (betweenTags.length > 0) {
    return '';
  }

  const tagPattern = /<\/?([a-zA-Z][a-zA-Z0-9:-]*)(\s+[^<>]*)?\/?>/g;
  const output: string[] = [];
  let hasRootSvg = false;
  let openDepth = 0;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = tagPattern.exec(withoutComments)) !== null) {
    if (withoutComments.slice(lastIndex, match.index).trim() !== '') {
      return '';
    }
    lastIndex = tagPattern.lastIndex;

    const fullTag = match[0];
    const isClosing = fullTag.startsWith('</');
    const isSelfClosing = fullTag.endsWith('/>');
    const tagName = match[1].toLowerCase();

    if (!ALLOWED_SVG_TAGS.has(tagName)) {
      return '';
    }

    if (tagName === 'svg') {
      hasRootSvg = true;
    }

    if (isClosing) {
      openDepth -= 1;
      if (openDepth < 0) return '';
      output.push(`</${tagName}>`);
      continue;
    }

    if (!isSelfClosing) {
      openDepth += 1;
    }

    const attrString = match[2] ?? '';
    const safeAttrs: string[] = [];
    const attrPattern = /([a-zA-Z_:][a-zA-Z0-9_.:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
    let attrMatch: RegExpExecArray | null;

    while ((attrMatch = attrPattern.exec(attrString)) !== null) {
      const attrName = attrMatch[1].toLowerCase();
      const attrValue = (attrMatch[2] ?? attrMatch[3] ?? '').trim();

      if (attrName.startsWith('on') || !ALLOWED_SVG_ATTRS.has(attrName)) {
        continue;
      }

      if (/javascript:|data:|vbscript:/i.test(attrValue)) {
        return '';
      }

      if (attrName === 'xmlns' && attrValue !== 'http://www.w3.org/2000/svg') {
        continue;
      }

      const escapedValue = attrValue
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');

      safeAttrs.push(`${attrMatch[1]}="${escapedValue}"`);
    }

    const attrSuffix = safeAttrs.length > 0 ? ` ${safeAttrs.join(' ')}` : '';
    output.push(`<${tagName}${attrSuffix}${isSelfClosing ? ' /' : ''}>`);
  }

  if (withoutComments.slice(lastIndex).trim() !== '' || openDepth !== 0) {
    return '';
  }

  return hasRootSvg ? output.join('') : '';
}
