import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const ENTRY_PATH = path.join(ROOT, 'services', 'carouselBridgeStore.ts');
const OUT_DIR = path.join(ROOT, 'public');
const OUT_FILE = 'carousel-bridge-store.js';
const OUT_PATH = path.join(OUT_DIR, OUT_FILE);

const HEADER = '// GENERATED FILE - DO NOT EDIT. Built from services/carouselBridgeStore.ts via npm run build:bridge.\n';

export async function buildBridge({ checkOnly = false } = {}) {
  const result = await build({
    configFile: false,
    publicDir: false,
    logLevel: 'silent',
    build: {
      lib: {
        entry: ENTRY_PATH,
        formats: ['es'],
        fileName: () => OUT_FILE,
      },
      outDir: OUT_DIR,
      emptyOutDir: false,
      minify: false,
      sourcemap: false,
      write: false,
    },
  });

  const outputs = Array.isArray(result) ? result : [result];
  const chunk = outputs[0]?.output?.find((item) => item.type === 'chunk');
  if (!chunk || !chunk.code) {
    throw new Error('Failed to compile services/carouselBridgeStore.ts into an ES module chunk.');
  }

  const generated = `${HEADER}${chunk.code.trimEnd()}\n`;

  if (checkOnly) {
    if (!fs.existsSync(OUT_PATH)) {
      throw new Error('Missing public/carousel-bridge-store.js. Run "npm run build:bridge".');
    }
    const current = fs.readFileSync(OUT_PATH, 'utf8');
    if (current.replace(/\r\n/g, '\n').trim() !== generated.replace(/\r\n/g, '\n').trim()) {
      throw new Error(
        'public/carousel-bridge-store.js is out of sync with services/carouselBridgeStore.ts. Run "npm run build:bridge".'
      );
    }
    console.log('✅ Bridge store check passed.');
    return;
  }

  fs.writeFileSync(OUT_PATH, generated, 'utf8');
  console.log('✅ Built public/carousel-bridge-store.js from services/carouselBridgeStore.ts.');
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const checkOnly = process.argv.includes('--check');
  try {
    await buildBridge({ checkOnly });
  } catch (err) {
    console.error(`❌ ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  }
}
