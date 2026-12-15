import { describe, expect, it } from 'vitest';
import { rewriteDocLinks } from './docs-links';

describe('rewriteDocLinks', () => {
  it('maps markdown docs links to documentation routes', () => {
    expect(rewriteDocLinks('<a href="KNOWN_LIMITATIONS.md">Known limitations</a>')).toBe(
      '<a href="/docs/KNOWN_LIMITATIONS">Known limitations</a>',
    );
  });

  it('handles dot-prefixed links and fragments', () => {
    expect(rewriteDocLinks('<a href="./PROOF_LIFECYCLE.md#tamper">Lifecycle</a>')).toBe(
      '<a href="/docs/PROOF_LIFECYCLE#tamper">Lifecycle</a>',
    );
  });

  it('leaves external, anchor and non-registry links untouched', () => {
    const html =
      '<a href="https://example.com">x</a><a href="#section">y</a><a href="README.md">z</a><a href="diagram.svg">d</a>';
    expect(rewriteDocLinks(html)).toBe(html);
  });
});
