import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const config = JSON.parse(fs.readFileSync(path.join(ROOT, 'config.json'), 'utf8'));
const baseUrl = (process.env.SMOKE_BASE_URL || config.siteUrl).replace(/\/$/, '');

const REQUIRED_PATHS = [
  '/',
  '/agent-manifest.json',
  '/llms.txt',
  '/carouselgen.network.json',
  '/bridge/action-bridge.html',
  '/site-actions.js',
  '/privacy.html',
  '/runtime/index.js',
  '/.well-known/nsdeploy.json',
];

const CORS_PATHS = ['/agent-manifest.json', '/carouselgen.network.json'];

async function main() {
  let failures = 0;

  for (const relPath of REQUIRED_PATHS) {
    const url = `${baseUrl}${relPath}`;
    try {
      const res = await fetch(url, { method: 'GET', redirect: 'follow' });
      if (res.status !== 200) {
        console.error(`❌ ${relPath} returned HTTP ${res.status}`);
        failures += 1;
        continue;
      }

      if (relPath === '/') {
        const csp = res.headers.get('content-security-policy') || '';
        if (!csp.includes("script-src 'self'")) {
          console.error(`❌ / missing expected Content-Security-Policy (got "${csp}")`);
          failures += 1;
        }
        const html = await res.text();
        if (html.includes('cdn.tailwindcss.com') || html.includes('esm.sh')) {
          console.error('❌ / HTML still references legacy CDN scripts (cdn.tailwindcss.com / esm.sh)');
          failures += 1;
        }
      } else if (CORS_PATHS.includes(relPath)) {
        const acao = res.headers.get('access-control-allow-origin') || '';
        if (acao !== '*') {
          console.error(`❌ ${relPath} missing Access-Control-Allow-Origin: * (got "${acao}")`);
          failures += 1;
        }
        await res.body?.cancel?.().catch(() => undefined);
      } else {
        await res.body?.cancel?.().catch(() => undefined);
      }

      console.log(`✅ ${res.status} ${relPath}`);
    } catch (err) {
      console.error(`❌ ${relPath} request failed: ${err instanceof Error ? err.message : String(err)}`);
      failures += 1;
    }
  }

  if (failures > 0) {
    process.exit(1);
  }
  console.log(`✅ All ${REQUIRED_PATHS.length} live endpoints, CSP, and CORS checks passed for ${baseUrl}.`);
}

main();
