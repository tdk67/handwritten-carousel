import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

function loadEnvKey() {
  if (process.env.OPENROUTER_API_KEY?.trim()) {
    return process.env.OPENROUTER_API_KEY.trim();
  }
  for (const envName of ['.env.local', '.env']) {
    const envPath = path.join(ROOT, envName);
    if (!fs.existsSync(envPath)) continue;
    const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
    for (const line of lines) {
      const match = /^OPENROUTER_API_KEY\s*=\s*(.+)$/.exec(line.trim());
      if (match) {
        return match[1].trim().replace(/^['"]|['"]$/g, '');
      }
    }
  }
  return '';
}

async function main() {
  const apiKey = loadEnvKey();
  if (!apiKey) {
    console.error('❌ OPENROUTER_API_KEY is not set in environment or .env/.env.local.');
    process.exit(1);
  }

  const withImage = process.argv.includes('--with-image');
  const config = JSON.parse(fs.readFileSync(path.join(ROOT, 'config.json'), 'utf8'));
  const textModel = config.openRouter.defaultTextModel;
  const imageModel = config.openRouter.defaultImageModel;

  const vite = await createServer({
    root: ROOT,
    server: { middlewareMode: true },
    appType: 'custom',
    logLevel: 'silent',
  });

  try {
    const client = await vite.ssrLoadModule('/services/openRouterClient.ts');

    console.log(`1. Validating OpenRouter key & configured models (${textModel}, ${imageModel})...`);
    const validation = await client.validateOpenRouterConfig(apiKey, textModel, imageModel);
    console.log('   Validation result:', JSON.stringify(validation));
    if (!validation.keyValid || !validation.textModelValid || !validation.imageModelValid) {
      throw new Error(`OpenRouter config validation failed: ${JSON.stringify(validation)}`);
    }

    console.log('2. Running live planCarousel smoke test...');
    const samplePost = [
      'Why clear diagrams beat walls of text in engineering reviews:',
      '1. Shared mental models expose edge cases early.',
      '2. Visual flows clarify ownership across boundaries.',
      '3. Concise labels prevent ambiguous terminology.',
    ].join('\n');

    const slides = await client.planCarousel(
      samplePost,
      [],
      { name: 'CarouselGen', website: 'handwritten-carousel.vercel.app' },
      apiKey,
      textModel
    );
    console.log(`   Planned ${slides.length} slides. Slide 1 title: "${slides[0]?.title}"`);

    if (withImage && slides[0]) {
      console.log('3. Running live generateSlideImage + Vision QA smoke test on slide 1...');
      const imgResult = await client.generateSlideImage(
        slides[0].visualPrompt,
        { name: 'CarouselGen', website: 'handwritten-carousel.vercel.app' },
        slides[0].textLabels.slice(0, 3),
        apiKey,
        textModel,
        imageModel
      );
      console.log(
        `   Image generated (${imgResult.imageUrl.slice(0, 32)}...), qaStatus=${imgResult.qaStatus}, attempts=${imgResult.attemptsUsed}`
      );
    }

    console.log('✅ Live OpenRouter smoke check passed.');
  } finally {
    await vite.close();
  }
}

main().catch((err) => {
  console.error(`❌ ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});
