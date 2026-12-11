import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  getExternalLinkProps,
  isExternalUrl,
  sanitizeSvg,
  sanitizeUrl,
  serializeJsonLd,
} from '../src/utils/security.ts';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');

function walkFiles(dir: string, exts: RegExp): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(fullPath, exts));
    } else if (exts.test(entry.name)) {
      results.push(fullPath);
    }
  }
  return results;
}

describe('security utilities', () => {
  it('serializeJsonLd prevents script tag breakout while keeping valid JSON', () => {
    const payload = {
      headline: '</script><script>alert("xss")</script><!--',
      answer: 'A & B > C < D\u2028\u2029',
    };
    const serialized = serializeJsonLd(payload);
    assert.equal(serialized.includes('</script>'), false);
    assert.equal(serialized.includes('<script>'), false);
    assert.equal(serialized.includes('<!--'), false);
    assert.equal(serialized.includes('&'), false);
    assert.deepEqual(JSON.parse(serialized), payload);
  });

  it('sanitizeUrl blocks dangerous schemes and preserves safe URLs', () => {
    assert.equal(sanitizeUrl('javascript:alert(1)'), '#');
    assert.equal(sanitizeUrl('  JaVaScRiPt:alert(1)'), '#');
    assert.equal(sanitizeUrl('data:text/html,<script>alert(1)</script>'), '#');
    assert.equal(sanitizeUrl('vbscript:msgbox(1)'), '#');
    assert.equal(sanitizeUrl('java\nscript:alert(1)'), '#');

    assert.equal(sanitizeUrl('/blog/post'), '/blog/post');
    assert.equal(sanitizeUrl('#features'), '#features');
    assert.equal(
      sanitizeUrl('https://github.com/druedaro/astro-seo-theme'),
      'https://github.com/druedaro/astro-seo-theme'
    );
    assert.equal(sanitizeUrl('mailto:hello@example.com'), 'mailto:hello@example.com');
    assert.equal(sanitizeUrl('tel:+15551234567'), 'tel:+15551234567');
  });

  it('getExternalLinkProps enforces rel="noopener noreferrer" on external URLs', () => {
    assert.equal(isExternalUrl('https://example.com'), true);
    assert.equal(isExternalUrl('http://example.com'), true);
    assert.equal(isExternalUrl('//example.com'), true);
    assert.equal(isExternalUrl('/docs'), false);
    assert.equal(isExternalUrl('#faq'), false);

    assert.deepEqual(getExternalLinkProps('https://github.com/druedaro/astro-seo-theme'), {
      target: '_blank',
      rel: 'noopener noreferrer',
    });
    assert.deepEqual(getExternalLinkProps('/docs'), {});
  });

  it('sanitizeSvg strips dangerous elements and event handlers', () => {
    const safe =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" class="w-6 h-6"><path d="M5 13l4 4L19 7" /></svg>';
    assert.ok(sanitizeSvg(safe).includes('<path d="M5 13l4 4L19 7" />'));

    assert.equal(sanitizeSvg('<svg><script>alert(1)</script></svg>'), '');
    assert.equal(sanitizeSvg('<svg><foreignObject><div>xss</div></foreignObject></svg>'), '');
    assert.equal(sanitizeSvg('<img src=x onerror=alert(1)>'), '');

    const strippedAttr = sanitizeSvg(
      '<svg onload="alert(1)"><path onclick="evil()" d="M0 0" /></svg>'
    );
    assert.equal(strippedAttr.includes('onload'), false);
    assert.equal(strippedAttr.includes('onclick'), false);
    assert.equal(strippedAttr.includes('alert'), false);
  });
});

describe('deployment security headers', () => {
  it('vercel.json enforces hardened CSP and security headers without unsafe-eval', () => {
    const vercelConfig = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'vercel.json'), 'utf8'));
    const headersList: Array<{ key: string; value: string }> = vercelConfig.headers[0].headers;
    const headerMap = new Map(headersList.map((h) => [h.key.toLowerCase(), h.value]));

    const csp = headerMap.get('content-security-policy') ?? '';
    assert.equal(csp.includes("'unsafe-eval'"), false, 'CSP must not include unsafe-eval');
    assert.ok(csp.includes("base-uri 'self'"), 'CSP must include base-uri self');
    assert.ok(csp.includes("object-src 'none'"), 'CSP must include object-src none');
    assert.ok(csp.includes("frame-ancestors 'none'"), 'CSP must include frame-ancestors none');

    assert.equal(headerMap.get('x-content-type-options'), 'nosniff');
    assert.ok(headerMap.get('strict-transport-security')?.includes('max-age=31536000'));
  });

  it('public/_headers enforces matching hardened headers for Netlify and Cloudflare Pages', () => {
    const headersFile = fs.readFileSync(path.join(ROOT_DIR, 'public/_headers'), 'utf8');
    assert.equal(headersFile.includes("'unsafe-eval'"), false);
    assert.ok(headersFile.includes("base-uri 'self'"));
    assert.ok(headersFile.includes("object-src 'none'"));
    assert.ok(headersFile.includes("frame-ancestors 'none'"));
    assert.ok(headersFile.includes('X-Content-Type-Options: nosniff'));
    assert.ok(headersFile.includes('Strict-Transport-Security: max-age=31536000'));
  });
});

describe('compiled bundle audit (dist/)', () => {
  const distDir = path.join(ROOT_DIR, 'dist');

  it('dist directory exists and contains no secrets, placeholder keys, or unsafe patterns', () => {
    assert.ok(fs.existsSync(distDir), 'dist/ must exist (run npm run build first)');

    const htmlFiles = walkFiles(distDir, /\.html$/i);
    assert.ok(htmlFiles.length > 0, 'dist/ must contain built HTML files');

    for (const file of htmlFiles) {
      const html = fs.readFileSync(file, 'utf8');

      // Ensure no residual Web3Forms placeholder key or unconfigured submission endpoint
      assert.equal(html.includes('YOUR_ACCESS_KEY_HERE'), false, `${file} leaked placeholder key`);
      assert.equal(
        html.includes('api.web3forms.com'),
        false,
        `${file} leaked unconfigured external form endpoint`
      );

      // Verify every external <a> tag includes rel="noopener noreferrer"
      const anchorTags = html.match(/<a\b[^>]*>/gi) ?? [];
      for (const tag of anchorTags) {
        const hrefMatch = tag.match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
        const href = hrefMatch?.[1] ?? hrefMatch?.[2] ?? '';
        if (/^(https?:)?\/\//i.test(href)) {
          const relMatch = tag.match(/\brel\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
          const relTokens = (relMatch?.[1] ?? relMatch?.[2] ?? '').toLowerCase().split(/\s+/);
          assert.ok(
            relTokens.includes('noopener') && relTokens.includes('noreferrer'),
            `External link in ${file} missing rel="noopener noreferrer": ${tag}`
          );
        }
      }

      // Verify JSON-LD scripts contain valid JSON and no raw </script> breakout
      const ldJsonMatches = html.matchAll(
        /<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi
      );
      for (const match of ldJsonMatches) {
        assert.doesNotThrow(() => JSON.parse(match[1]), `Invalid JSON-LD in ${file}`);
      }
    }

    const jsFiles = walkFiles(distDir, /\.(js|mjs)$/i);
    for (const file of jsFiles) {
      const code = fs.readFileSync(file, 'utf8');
      assert.equal(/\beval\s*\(/.test(code), false, `${file} contains eval(`);
      assert.equal(/\bnew\s+Function\s*\(/.test(code), false, `${file} contains new Function(`);
      assert.equal(
        /(sk_live_|pk_live_|ghp_|AKIA[0-9A-Z]{16})/.test(code),
        false,
        `${file} contains credential pattern`
      );
    }
  });
});
