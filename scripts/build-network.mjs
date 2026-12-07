import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseHocon } from '../public/runtime/hocon.js';
import { AgentNetwork, validateNetwork } from '../public/runtime/kernel.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const CONFIG_PATH = path.join(ROOT, 'config.json');
const HOCON_PATH = path.join(ROOT, 'agentic', 'carouselgen.hocon');
const NETWORK_OUT_PATH = path.join(ROOT, 'public', 'carouselgen.network.json');
const MANIFEST_PATH = path.join(ROOT, 'public', 'agent-manifest.json');
const LLMS_PATH = path.join(ROOT, 'public', 'llms.txt');
const INDEX_HTML_PATH = path.join(ROOT, 'index.html');
const BRIDGE_HTML_PATH = path.join(ROOT, 'public', 'bridge', 'action-bridge.html');
const BRIDGE_MANIFEST_PATH = path.join(ROOT, 'public', 'bridge', 'agent-manifest.json');
const BRIDGE_ACTIONS_PATH = path.join(ROOT, 'public', 'bridge', 'bridge-actions.js');
const SITE_ACTIONS_PATH = path.join(ROOT, 'public', 'site-actions.js');

function assertRequiredFiles() {
  for (const file of [
    CONFIG_PATH,
    HOCON_PATH,
    MANIFEST_PATH,
    LLMS_PATH,
    INDEX_HTML_PATH,
    BRIDGE_HTML_PATH,
    BRIDGE_MANIFEST_PATH,
    BRIDGE_ACTIONS_PATH,
    SITE_ACTIONS_PATH,
  ]) {
    if (!fs.existsSync(file)) {
      throw new Error(`Missing required Open Agentic Web file: ${file}`);
    }
  }
}

function assertSlideRangeConsistent(minSlides, maxSlides, files) {
  const asciiRange = `${minSlides}-${maxSlides}`;
  const dashRange = `${minSlides}–${maxSlides}`;
  const toRange = `${minSlides} to ${maxSlides}`;

  for (const { label, content } of files) {
    if (
      !content.includes(asciiRange) &&
      !content.includes(dashRange) &&
      !content.includes(toRange)
    ) {
      throw new Error(
        `Slide count range "${asciiRange}" from config.json is missing or out of sync in ${label}.`
      );
    }
  }
}

export function buildNetwork({ checkOnly = false } = {}) {
  assertRequiredFiles();

  const config = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
  const minSlides = config?.carousel?.minSlides;
  const maxSlides = config?.carousel?.maxSlides;
  if (!Number.isInteger(minSlides) || !Number.isInteger(maxSlides) || maxSlides < minSlides) {
    throw new Error('Invalid carousel.minSlides / carousel.maxSlides in config.json.');
  }

  const hoconRaw = fs.readFileSync(HOCON_PATH, 'utf8');
  const manifestRaw = fs.readFileSync(MANIFEST_PATH, 'utf8');
  const llmsRaw = fs.readFileSync(LLMS_PATH, 'utf8');
  const indexHtmlRaw = fs.readFileSync(INDEX_HTML_PATH, 'utf8');

  assertSlideRangeConsistent(minSlides, maxSlides, [
    { label: 'agentic/carouselgen.hocon', content: hoconRaw },
    { label: 'public/agent-manifest.json', content: manifestRaw },
    { label: 'public/llms.txt', content: llmsRaw },
    { label: 'index.html', content: indexHtmlRaw },
  ]);

  const parsed = parseHocon(hoconRaw);
  const network = new AgentNetwork(parsed);
  const validation = validateNetwork(network);

  if (validation.errors.length > 0) {
    throw new Error(`Network validation failed:\n- ${validation.errors.join('\n- ')}`);
  }

  const frontMan = network.findFrontMan();
  if (!frontMan) {
    throw new Error('Network has no front_man agent.');
  }

  const manifest = JSON.parse(manifestRaw);
  const entry = (manifest.networks || [])[0];
  if (!entry) {
    throw new Error('public/agent-manifest.json has no networks entry.');
  }
  if (entry.front_man !== frontMan) {
    throw new Error(`Manifest front_man "${entry.front_man}" does not match network front_man "${frontMan}".`);
  }

  const hoconQueries = JSON.stringify(parsed?.metadata?.sample_queries || []);
  const manifestQueries = JSON.stringify(entry.sample_queries || []);
  if (hoconQueries !== manifestQueries) {
    throw new Error('sample_queries in agentic/carouselgen.hocon and public/agent-manifest.json do not match.');
  }

  const serialized = JSON.stringify(parsed, null, 2);

  if (checkOnly) {
    if (!fs.existsSync(NETWORK_OUT_PATH)) {
      throw new Error('Missing public/carouselgen.network.json. Run "npm run build:network".');
    }
    const current = fs.readFileSync(NETWORK_OUT_PATH, 'utf8');
    if (current.replace(/\r\n/g, '\n').trim() !== serialized.replace(/\r\n/g, '\n').trim()) {
      throw new Error('public/carouselgen.network.json is out of sync with agentic/carouselgen.hocon. Run "npm run build:network".');
    }
    console.log(`✅ Network check passed (front_man=${frontMan}, errors=0, warnings=${validation.warnings.length}).`);
    return;
  }

  fs.writeFileSync(NETWORK_OUT_PATH, serialized, 'utf8');
  console.log(`✅ Built public/carouselgen.network.json (front_man=${frontMan}).`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const checkOnly = process.argv.includes('--check');
  try {
    buildNetwork({ checkOnly });
  } catch (err) {
    console.error(`❌ ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  }
}
