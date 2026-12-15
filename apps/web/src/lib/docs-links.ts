import path from 'node:path';
import { findDoc } from '@/content/docs';

const ABSOLUTE_OR_ANCHOR = /^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i;

export function rewriteDocLinks(html: string): string {
  return html.replace(/\bhref="([^"]+)"/g, (match, url: string) => {
    if (ABSOLUTE_OR_ANCHOR.test(url)) return match;
    const [rawPath = '', hash] = url.split('#');
    const normalized = rawPath.replace(/^\.\//, '');
    if (!/\.md$/i.test(normalized)) return match;
    const slug = path.posix.basename(normalized, '.md').toUpperCase();
    if (!findDoc(slug)) return match;
    return `href="/docs/${slug}${hash ? `#${hash}` : ''}"`;
  });
}
