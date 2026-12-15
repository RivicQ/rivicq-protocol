import { copyFile, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { marked } from 'marked';

const root = path.resolve(import.meta.dirname, '..');
const outDir = path.join(root, '_site');
const docsDir = path.join(root, 'docs');
const siteSource = path.join(root, 'site');
const repoUrl = 'https://github.com/RivicQ/rivicq-protocol';
const siteUrl = 'https://rivicq.github.io/rivicq-protocol';
const categories = ['Overview', 'Protocol', 'Security', 'Developers', 'Operations', 'Release'];

marked.setOptions({ gfm: true });

const escapeHtml = (value = '') =>
  String(value).replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[char]);

const registry = await readFile(path.join(root, 'apps/web/src/content/docs.ts'), 'utf8');
const metaPattern =
  /\{\s*slug:\s*'([^']+)',\s*title:\s*'([^']+)',\s*description:\s*'([^']+)',\s*category:\s*'([^']+)',\s*\}/g;
const docs = [...registry.matchAll(metaPattern)].map((match) => ({
  slug: match[1],
  title: match[2],
  description: match[3],
  category: match[4],
}));
if (docs.length === 0) throw new Error('No documentation metadata found in apps/web/src/content/docs.ts');

const markdownFiles = (await readdir(docsDir)).filter((name) => name.endsWith('.md'));
if (markdownFiles.length !== docs.length) {
  throw new Error(`Doc registry has ${docs.length} entries but docs/ has ${markdownFiles.length} markdown files`);
}
for (const doc of docs) {
  if (!markdownFiles.includes(`${doc.slug}.md`)) throw new Error(`Missing docs/${doc.slug}.md for registry entry`);
}

function rewriteLinks(html, { mode, prefix }) {
  return html.replace(/\b(href|src)="([^"]+)"/g, (match, attr, url) => {
    if (/^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(url)) return match;
    if (attr === 'src') {
      if (url.includes('brand/rivicq-logo.svg')) return `${attr}="${prefix}assets/rivicq-logo.svg"`;
      return match;
    }
    const [rawPath, hash] = url.split('#');
    const suffix = hash ? `#${hash}` : '';
    const normalized = rawPath.replace(/^\.\//, '');
    if (mode === 'docs') {
      if (/\.md$/i.test(normalized)) {
        const slug = path.posix.basename(normalized, '.md');
        return `href="${slug}.html${suffix}"`;
      }
      const repoPath = path.posix.normalize(path.posix.join('docs', normalized)).replace(/^\.\.\//, '');
      return `href="${repoUrl}/blob/main/${repoPath}${suffix}"`;
    }
    if (normalized === 'README.md') return `href="index.html${suffix}"`;
    if (normalized.startsWith('docs/') && /\.md$/i.test(normalized)) {
      const slug = path.posix.basename(normalized, '.md');
      return `href="docs/${slug}.html${suffix}"`;
    }
    return `href="${repoUrl}/blob/main/${normalized}${suffix}"`;
  });
}

function externalize(html) {
  return html.replace(
    /<a href="(https?:\/\/[^"]+)"/g,
    '<a href="$1" target="_blank" rel="noreferrer"',
  );
}

function renderMarkdown(markdown, options) {
  const html = marked.parse(markdown, { async: false });
  return externalize(rewriteLinks(html, options));
}

function footerNav(prefix) {
  const links = [
    [`${prefix}docs/index.html`, `All ${docs.length} documents`],
    [`${prefix}docs/ZKP_CORE_IDEA.html`, 'Zero-knowledge core idea'],
    [`${prefix}docs/PRIVACY_PASSPORT.html`, 'Privacy Passport'],
    [`${prefix}docs/API_REFERENCE.html`, 'API reference'],
    [`${prefix}docs/KNOWN_LIMITATIONS.html`, 'Known limitations'],
    [`${prefix}architecture/privacy-passport.html`, 'Privacy Passport diagram'],
    [`${prefix}architecture/zkp-core-idea.html`, 'ZKP diagram'],
    [repoUrl, 'GitHub source'],
    ['https://rivicq.com', 'RivicQ'],
  ];
  const external = new Set([repoUrl, 'https://rivicq.com']);
  return `<nav class="footer-nav" aria-label="Documentation and project links">
    ${links
      .map(([href, label]) =>
        external.has(href)
          ? `<a href="${href}" target="_blank" rel="noreferrer">${label}</a>`
          : `<a href="${href}">${label}</a>`,
      )
      .join('\n    ')}
  </nav>`;
}

function shell({ title, description, prefix = '', active = '', content }) {
  const navLink = (key, href, label) =>
    `<a href="${href}"${active === key ? ' aria-current="page"' : ''}>${label}</a>`;
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}">
  <link rel="icon" href="${prefix}assets/rivicq-logo.svg" type="image/svg+xml">
  <link rel="stylesheet" href="${prefix}assets/pages.css">
</head>
<body>
  <header class="topbar">
    <a class="brand" href="${prefix}index.html">
      <img src="${prefix}assets/rivicq-logo.svg" alt="" width="28" height="28">
      <span>RivicQ Protocol</span>
    </a>
    <nav aria-label="Primary">
      ${navLink('home', `${prefix}index.html`, 'Home')}
      ${navLink('docs', `${prefix}docs/index.html`, 'Docs')}
      ${navLink('passport', `${prefix}architecture/privacy-passport.html`, 'Privacy Passport')}
      ${navLink('zkp', `${prefix}architecture/zkp-core-idea.html`, 'ZKP core idea')}
      <a href="${repoUrl}" target="_blank" rel="noreferrer">GitHub</a>
    </nav>
  </header>
  ${content}
  <footer class="site-footer">
    ${footerNav(prefix)}
    <p>RivicQ Protocol v0.2.0-pilot.1 · MIT · <a href="${repoUrl}">GitHub repository</a> · <a href="${siteUrl}">GitHub Pages</a></p>
    <p class="muted">Generated from repository documentation at build time. Not independently audited; demo credentials are not identity.</p>
  </footer>
</body>
</html>
`;
}

function docCards(entries, prefix = '') {
  return entries
    .map(
      (doc) => `<a class="card doc-card" href="${prefix}${doc.slug}.html">
        <span class="eyebrow">${escapeHtml(doc.category)}</span>
        <strong>${escapeHtml(doc.title)}</strong>
        <span>${escapeHtml(doc.description)}</span>
      </a>`,
    )
    .join('\n');
}

function sidebar(activeSlug, { docPrefix = '', rootPrefix = '' } = {}) {
  return `<aside class="sidebar">
    <a class="sidebar-home" href="${rootPrefix}docs/index.html">Documentation home</a>
    ${categories
      .map((category) => {
        const entries = docs.filter((doc) => doc.category === category);
        if (entries.length === 0) return '';
        return `<section>
          <h2>${escapeHtml(category)}</h2>
          <ul>
            ${entries
              .map(
                (doc) => `<li><a href="${docPrefix}${doc.slug}.html"${
                  doc.slug === activeSlug ? ' aria-current="page"' : ''
                }>${escapeHtml(doc.title)}</a></li>`,
              )
              .join('\n')}
          </ul>
        </section>`;
      })
      .join('\n')}
    <section>
      <h2>Architecture diagrams</h2>
      <ul>
        <li><a href="${rootPrefix}architecture/privacy-passport.html">Privacy Passport</a></li>
        <li><a href="${rootPrefix}architecture/zkp-core-idea.html">ZKP core idea</a></li>
      </ul>
    </section>
  </aside>`;
}

await rm(outDir, { recursive: true, force: true });
await mkdir(path.join(outDir, 'assets'), { recursive: true });
await mkdir(path.join(outDir, 'docs'), { recursive: true });
await mkdir(path.join(outDir, 'architecture'), { recursive: true });

await copyFile(path.join(siteSource, 'pages.css'), path.join(outDir, 'assets', 'pages.css'));
await copyFile(
  path.join(root, 'apps/web/public/brand/rivicq-logo.svg'),
  path.join(outDir, 'assets', 'rivicq-logo.svg'),
);
const diagramStyle = `<style id="rivicq-pages-site-links">
  .archify-site-links { display: flex; flex-wrap: wrap; gap: 0.35rem 0.85rem; margin-top: 0.55rem; font-family: ui-monospace, 'SFMono-Regular', Menlo, monospace; font-size: 0.72rem; letter-spacing: 0.01em; }
  .archify-site-links a { color: var(--text-muted); text-decoration: underline; text-decoration-color: color-mix(in srgb, var(--text-muted) 45%, transparent); text-underline-offset: 3px; }
  .archify-site-links a:hover { color: var(--text); }
  html[data-present="true"] .archify-site-links, html[data-embed="true"] .archify-site-links { display: none; }
  @media print { .archify-site-links { display: none !important; } }
</style>`;

async function writeDiagramPage(sourceName, targetName, { siblingHref, siblingLabel }) {
  let html = await readFile(path.join(siteSource, 'archify', sourceName), 'utf8');
  if (!html.includes('rivicq-pages-site-links')) {
    html = html.replace('</head>', `  ${diagramStyle}\n</head>`);
    const links = `<nav class="archify-site-links" aria-label="RivicQ Protocol site links">
        <a href="../index.html">RivicQ Protocol home</a>
        <a href="../docs/index.html">All documentation</a>
        <a href="${siblingHref}">${siblingLabel}</a>
        <a href="${repoUrl}" target="_blank" rel="noreferrer">GitHub source</a>
      </nav>`;
    html = html.replace(/(<p class="subtitle">[\s\S]*?<\/p>)/, `$1\n      ${links}`);
  }
  await writeFile(path.join(outDir, 'architecture', targetName), html);
}

await writeDiagramPage('privacy-passport.html', 'privacy-passport.html', {
  siblingHref: 'zkp-core-idea.html',
  siblingLabel: 'Open ZKP core idea diagram',
});
await writeDiagramPage('zkp-core-idea.html', 'zkp-core-idea.html', {
  siblingHref: 'privacy-passport.html',
  siblingLabel: 'Open Privacy Passport diagram',
});
await writeFile(path.join(outDir, '.nojekyll'), '');

const startHere = ['ZKP_CORE_IDEA', 'PRODUCT_OVERVIEW', 'PRIVACY_PASSPORT', 'API_REFERENCE']
  .map((slug) => docs.find((doc) => doc.slug === slug))
  .filter(Boolean);

const landingContent = `<main>
  <section class="hero">
    <div class="hero-grid">
      <div>
        <p class="eyebrow">v0.2.0-pilot.1 · Controlled Pilot</p>
        <h1>Verify without <span>over-disclosing.</span></h1>
        <p class="lede">RivicQ Protocol is privacy-preserving verification infrastructure with real zero-knowledge proof workflows, cryptographic commitments, Poseidon Merkle proofs, selective-disclosure credentials and a versioned verification API.</p>
        <div class="hero-actions">
          <a class="button primary" href="docs/ZKP_CORE_IDEA.html">Start with zero-knowledge</a>
          <a class="button" href="docs/index.html">All documentation</a>
          <a class="button ghost" href="${repoUrl}" target="_blank" rel="noreferrer">GitHub repository</a>
        </div>
      </div>
      <div class="hero-note">
        <strong>Honest status</strong>
        <p>Controlled pilot. No independent third-party audit. No production issuer lifecycle. Public demo keys and local confidential-compute simulation only.</p>
        <a href="docs/KNOWN_LIMITATIONS.html">Read known limitations →</a>
      </div>
    </div>
  </section>

  <section class="section">
    <div class="section-head">
      <h2>Start here</h2>
      <a href="docs/index.html">Browse all ${docs.length} documents →</a>
    </div>
    <div class="grid cards">
      ${docCards(startHere, 'docs/')}
    </div>
  </section>

  <section class="section">
    <div class="section-head">
      <h2>Interactive architecture diagrams</h2>
      <span class="muted">Self-contained Archify designs</span>
    </div>
    <div class="grid two">
      <a class="card diagram-card" href="architecture/privacy-passport.html">
        <span class="eyebrow">Architecture</span>
        <strong>Privacy Passport · the entire system</strong>
        <span>Holder, browser witness boundary, issue and verify routes, demo issuers, local enclave runtime, passport core and crypto primitives.</span>
        <span class="card-link">Open interactive diagram →</span>
      </a>
      <a class="card diagram-card" href="architecture/zkp-core-idea.html">
        <span class="eyebrow">Sequence · ZKP core idea</span>
        <strong>Schnorr in one exchange</strong>
        <span>Prove knowledge of x without sending x: commit, challenge, respond and check, with what the verifier learns and what never leaves the holder.</span>
        <span class="card-link">Open interactive diagram →</span>
      </a>
    </div>
  </section>

  ${categories
    .map((category) => {
      const entries = docs.filter((doc) => doc.category === category);
      if (entries.length === 0) return '';
      return `<section class="section">
        <div class="section-head">
          <h2>${escapeHtml(category)}</h2>
          <span class="muted">${entries.length} documents</span>
        </div>
        <div class="grid cards">
          ${docCards(entries, 'docs/')}
        </div>
      </section>`;
    })
    .join('\n')}
</main>`;

await writeFile(
  path.join(outDir, 'index.html'),
  shell({
    title: 'RivicQ Protocol · Documentation',
    description:
      'RivicQ Protocol documentation: zero-knowledge core idea, architecture, Privacy Passport, proof lifecycle, API, SDK, security and deployment.',
    active: 'home',
    content: landingContent,
  }),
);

const docsIndexContent = `<main class="page">
  <div class="page-head">
    <p class="eyebrow">Documentation</p>
    <h1>Everything, including the inconvenient parts</h1>
    <p class="lede">All ${docs.length} documents, rendered from the repository at build time. Start with the zero-knowledge core idea, then follow the protocol, security and deployment detail.</p>
  </div>
  <div class="grid cards">
    ${docCards(startHere, '')}
  </div>
  ${categories
    .map((category) => {
      const entries = docs.filter((doc) => doc.category === category);
      if (entries.length === 0) return '';
      return `<section class="section">
        <div class="section-head">
          <h2>${escapeHtml(category)}</h2>
          <span class="muted">${entries.length} documents</span>
        </div>
        <div class="grid cards">
          ${docCards(entries, '')}
        </div>
      </section>`;
    })
    .join('\n')}
</main>`;

await writeFile(
  path.join(outDir, 'docs', 'index.html'),
  shell({
    title: 'Documentation · RivicQ Protocol',
    description: 'All RivicQ Protocol documentation, rendered from the repository.',
    prefix: '../',
    active: 'docs',
    content: docsIndexContent,
  }),
);

for (const [index, doc] of docs.entries()) {
  const markdown = await readFile(path.join(docsDir, `${doc.slug}.md`), 'utf8');
  const html = renderMarkdown(markdown, { mode: 'docs', prefix: '../' });
  const previous = docs[index - 1];
  const next = docs[index + 1];
  const pager = `<nav class="pager" aria-label="Document navigation">
    ${previous ? `<a href="${previous.slug}.html"><span>Previous</span><strong>${escapeHtml(previous.title)}</strong></a>` : '<span></span>'}
    ${next ? `<a class="next" href="${next.slug}.html"><span>Next</span><strong>${escapeHtml(next.title)}</strong></a>` : ''}
  </nav>`;
  const content = `<div class="layout">
    ${sidebar(doc.slug, { docPrefix: '', rootPrefix: '../' })}
    <main class="doc-main">
      <nav class="crumbs" aria-label="Breadcrumb"><a href="../index.html">Home</a> / <a href="index.html">Docs</a> / <span>${escapeHtml(doc.slug)}</span></nav>
      <article class="prose">${html}</article>
      ${pager}
    </main>
  </div>`;
  await writeFile(
    path.join(outDir, 'docs', `${doc.slug}.html`),
    shell({
      title: `${doc.title} · RivicQ Protocol`,
      description: doc.description,
      prefix: '../',
      active: 'docs',
      content,
    }),
  );
}

const notFound = `<main class="page narrow">
  <p class="eyebrow">404</p>
  <h1>Page not found</h1>
  <p class="lede">The page you requested is not part of this documentation site.</p>
  <div class="hero-actions">
    <a class="button primary" href="index.html">Back to home</a>
    <a class="button" href="docs/index.html">All documentation</a>
  </div>
</main>`;
await writeFile(
  path.join(outDir, '404.html'),
  shell({
    title: 'Page not found · RivicQ Protocol',
    description: 'Page not found.',
    content: notFound,
  }),
);

console.log(`[github-pages] built ${docs.length} docs, landing, 404 and 2 diagrams into _site/`);
