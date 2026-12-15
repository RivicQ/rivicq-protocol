#!/usr/bin/env node
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const webDir = path.join(root, 'apps', 'web');
const reportsDir = path.join(__dirname, 'reports');
const browserJsonPath = path.join(reportsDir, 'browser-latest.json');
const browserMdPath = path.join(reportsDir, 'browser-latest.md');

function findChrome() {
  const explicit = process.env.CHROME_PATH;
  const candidates = [
    explicit,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ].filter(Boolean);
  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate;
  }
  const which = spawnSync(process.platform === 'win32' ? 'where' : 'which', ['google-chrome'], { encoding: 'utf8' });
  if (which.status === 0 && which.stdout.trim()) return which.stdout.trim().split(/\r?\n/)[0];
  throw new Error('Chrome/Chromium not found. Set CHROME_PATH to a Chrome binary and re-run.');
}

function gitHead() {
  const result = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' });
  return result.status === 0 ? result.stdout.trim() : undefined;
}

function waitForPort(port) {
  return {
    port,
    baseUrl: `http://127.0.0.1:${port}`,
    async wait(timeoutMs = 30000) {
      const deadline = Date.now() + timeoutMs;
      let lastError;
      while (Date.now() < deadline) {
        try {
          const response = await fetch(`${this.baseUrl}/benchmarks`);
          if (response.ok) {
            await response.text();
            return;
          }
          lastError = new Error(`HTTP ${response.status}`);
        } catch (error) {
          lastError = error;
        }
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
      throw new Error(`Next.js server did not become ready: ${lastError instanceof Error ? lastError.message : String(lastError)}`);
    },
  };
}

function connectCdp(url) {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(url);
    let nextId = 1;
    const pending = new Map();
    socket.addEventListener('open', () => {
      resolve({
        send(method, params = {}) {
          const id = nextId++;
          return new Promise((res, rej) => {
            pending.set(id, { res, rej });
            socket.send(JSON.stringify({ id, method, params }));
          });
        },
        close() {
          try { socket.close(); } catch { /* ignore */ }
        },
      });
    });
    socket.addEventListener('message', (event) => {
      let message;
      try { message = JSON.parse(String(event.data)); } catch { return; }
      if (message.id && pending.has(message.id)) {
        const { res, rej } = pending.get(message.id);
        pending.delete(message.id);
        if (message.error) rej(new Error(`${message.error.message ?? 'CDP error'} (${message.error.code ?? 'unknown'})`));
        else res(message.result);
      }
    });
    socket.addEventListener('error', (event) => {
      reject(new Error(`CDP WebSocket error: ${event?.message ?? 'connection failed'}`));
    });
  });
}

async function evaluate(cdp, expression) {
  const result = await cdp.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: false });
  if (result.exceptionDetails) {
    throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text ?? 'Evaluation failed');
  }
  return result.result?.value;
}

async function waitForExpression(cdp, expression, { timeoutMs = 20000, intervalMs = 150, label = expression } = {}) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const value = await evaluate(cdp, expression);
      if (value) return value;
    } catch {
      // Context may be navigating; keep polling until timeout.
    }
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
  throw new Error(`Timed out waiting for: ${label}`);
}

async function main() {
  const badgePath = path.join(webDir, '.next', 'BUILD_ID');
  if (!existsSync(badgePath)) {
    throw new Error('No production build found. Run `npm run build` first, then `npm run bench:browser`.');
  }
  const chromePath = findChrome();
  const port = Number(process.env.BENCHMARK_PORT ?? 4317);
  const serverUrl = waitForPort(port);
  const nextBin = path.join(root, 'node_modules', 'next', 'dist', 'bin', 'next');
  if (!existsSync(nextBin)) throw new Error(`Next.js binary not found at ${nextBin}. Run npm install.`);

  const profileDir = mkdtempSync(path.join(tmpdir(), 'rivicq-chrome-'));
  let server;
  let chrome;
  let cdp;
  try {
    server = spawn(process.execPath, [nextBin, 'start', '-p', String(port), '-H', '127.0.0.1'], {
      cwd: webDir,
      env: { ...process.env, NODE_ENV: 'production' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let serverLog = '';
    server.stdout.on('data', (chunk) => { serverLog += chunk; });
    server.stderr.on('data', (chunk) => { serverLog += chunk; });
    await serverUrl.wait(30000);

    const chromeArgs = [
      '--headless=new',
      '--remote-debugging-port=0',
      `--user-data-dir=${profileDir}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-background-networking',
      '--disable-component-update',
      '--disable-extensions',
      '--disable-default-apps',
      '--disable-sync',
      '--mute-audio',
      '--hide-scrollbars',
      '--window-size=1280,900',
      '--remote-allow-origins=*',
    ];
    if (process.env.CI) chromeArgs.push('--no-sandbox', '--disable-dev-shm-usage');
    chromeArgs.push('about:blank');
    chrome = spawn(chromePath, chromeArgs, { stdio: ['ignore', 'pipe', 'pipe'] });

    const browserWsUrl = await new Promise((resolve, reject) => {
      let stderr = '';
      const timer = setTimeout(() => reject(new Error(`Chrome DevTools endpoint not ready. Output: ${stderr.slice(-1200)}`)), 20000);
      chrome.stderr.on('data', (chunk) => {
        stderr += chunk;
        const match = stderr.match(/DevTools listening on (ws:\/\/[^\s]+)/);
        if (match) {
          clearTimeout(timer);
          resolve(match[1]);
        }
      });
      chrome.on('error', (error) => { clearTimeout(timer); reject(error); });
      chrome.on('exit', (code) => {
        clearTimeout(timer);
        if (!stderr.includes('DevTools listening on')) reject(new Error(`Chrome exited (${code}) before DevTools was ready: ${stderr.slice(-1200)}`));
      });
    });

    const debugPort = new URL(browserWsUrl).port;
    const targetResponse = await fetch(`http://127.0.0.1:${debugPort}/json/new?${encodeURIComponent('about:blank')}`, { method: 'PUT' });
    if (!targetResponse.ok) throw new Error(`Could not create Chrome tab: HTTP ${targetResponse.status}`);
    const target = await targetResponse.json();
    cdp = await connectCdp(target.webSocketDebuggerUrl);
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
    await cdp.send('Page.navigate', { url: `${serverUrl.baseUrl}/benchmarks` });
    await waitForExpression(
      cdp,
      "document.readyState === 'complete' && !!document.querySelector('[data-benchmark-run]') && !!document.querySelector('[data-benchmark-status=\"idle\"]')",
      { timeoutMs: 30000, label: 'benchmarks page hydration' },
    );
    await new Promise((resolve) => setTimeout(resolve, 1800));

    await evaluate(cdp, "document.querySelector('[data-benchmark-run]').click(); true");
    try {
      await waitForExpression(
        cdp,
        "document.querySelector('[data-benchmark-status]')?.getAttribute('data-benchmark-status') === 'complete' && !!window.__rivicqBrowserBenchmarkReport",
        { timeoutMs: 120000, intervalMs: 300, label: 'browser benchmark completion' },
      );
    } catch (error) {
      const pageStatus = await evaluate(cdp, "document.querySelector('[data-benchmark-status]')?.getAttribute('data-benchmark-status') ?? 'missing'").catch(() => 'unavailable');
      throw new Error(`${error.message} (page status: ${pageStatus})`);
    }

    const serialized = await evaluate(cdp, 'JSON.stringify(window.__rivicqBrowserBenchmarkReport)');
    if (typeof serialized !== 'string') throw new Error('Browser report was not serialized.');
    const browserReport = JSON.parse(serialized);

    const cpuModel = (await import('node:os')).cpus()?.[0]?.model ?? 'unknown';
    const report = {
      schema: 'rivicq.browser-benchmark-report.v1',
      generatedAt: new Date().toISOString(),
      environment: {
        node: process.version,
        platform: process.platform,
        arch: process.arch,
        cpuModel,
        cpuCount: (await import('node:os')).cpus()?.length ?? 0,
        gitCommit: gitHead(),
        userAgent: browserReport.environment?.userAgent,
        hardwareConcurrency: browserReport.environment?.hardwareConcurrency,
        deviceMemoryGb: browserReport.environment?.deviceMemoryGb ?? null,
        location: browserReport.environment?.location,
        browserMode: 'Headless Chrome driven over CDP by benchmarks/browser-run.mjs',
        viewport: '1280x900',
      },
      methodology: {
        ...browserReport.methodology,
        page: '/benchmarks',
        automation: 'Chrome DevTools Protocol; button click via Runtime.evaluate',
        productionBuild: true,
      },
      limitations: [
        ...(browserReport.limitations ?? []),
        'Headless Chrome on this host with synthetic inputs; not a device-fleet, rendering, network or capacity benchmark.',
      ],
      cases: (browserReport.cases ?? []).map((entry) => ({
        id: entry.id,
        name: entry.name,
        category: 'browser-core',
        iterations: entry.iterations,
        medianMs: entry.medianMs,
        meanMs: entry.meanMs,
        p95Ms: entry.p95Ms,
        opsPerSec: entry.opsPerSec,
      })),
    };

    mkdirSync(reportsDir, { recursive: true });
    writeFileSync(browserJsonPath, `${JSON.stringify(report, null, 2)}\n`);
    const lines = [
      '# RivicQ Protocol — browser benchmark report',
      '',
      `Generated: ${report.generatedAt}`,
      `Git commit: ${report.environment.gitCommit ?? 'working tree (no commit)'}`,
      `Headless Chrome: ${report.environment.userAgent ?? 'unknown'}`,
      `Host CPU: ${report.environment.cpuModel} (${report.environment.cpuCount} logical CPUs)`,
      `Node: ${report.environment.node} on ${report.environment.platform}/${report.environment.arch}`,
      `Method: ${report.methodology.iterations} measured iterations + ${report.methodology.warmup} warm-up per case in a production build via CDP.`,
      '',
      '| Case | Median ms | p95 ms | Mean ms | Ops/s | n |',
      '| --- | ---: | ---: | ---: | ---: | ---: |',
      ...report.cases.map((entry) => `| ${entry.name} (\`${entry.id}\`) | ${entry.medianMs.toFixed(3)} | ${entry.p95Ms.toFixed(3)} | ${entry.meanMs.toFixed(3)} | ${entry.opsPerSec.toFixed(1)} | ${entry.iterations} |`),
      '',
      '## Limitations',
      '',
      ...report.limitations.map((item) => `- ${item}`),
      '',
    ];
    writeFileSync(browserMdPath, lines.join('\n'));
    console.log(`Browser benchmark complete: ${report.cases.length} cases.`);
    console.log(`Wrote ${path.relative(root, browserJsonPath)} and ${path.relative(root, browserMdPath)}`);
    for (const entry of report.cases) {
      console.log(`  ${entry.id.padEnd(20)} median ${entry.medianMs.toFixed(3)} ms  (${entry.opsPerSec.toFixed(1)} ops/s)`);
    }
  } finally {
    try { cdp?.close(); } catch { /* ignore */ }
    try { chrome?.kill('SIGTERM'); } catch { /* ignore */ }
    try { server?.kill('SIGTERM'); } catch { /* ignore */ }
    await new Promise((resolve) => setTimeout(resolve, 200));
    try { chrome?.kill('SIGKILL'); } catch { /* ignore */ }
    try { server?.kill('SIGKILL'); } catch { /* ignore */ }
    try { rmSync(profileDir, { recursive: true, force: true }); } catch { /* ignore */ }
  }
}

main().catch((error) => {
  console.error(`Browser benchmark failed: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
});
